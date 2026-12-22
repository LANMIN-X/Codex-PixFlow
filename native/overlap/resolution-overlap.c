/* Small private CPU routine for bidirectional optical matching on seam ribbons.
 * No runtime deps beyond libc/libm, no whole-image deformation. All dimensions
 * and buffers are caller-owned; failures leave the established compositor in use. */
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

#define EXPORT __attribute__((visibility("default")))
static int imin(int a,int b){return a<b?a:b;}
static int imax(int a,int b){return a>b?a:b;}
static float clip(float a,float l,float r){return a<l?l:a>r?r:a;}
static float ease(float a){a=clip(a,0,1);return a*a*(3-2*a);}
static float linear(const float *g,int w,int h,float x,float y){
    x=clip(x,0,(float)(w-1)); y=clip(y,0,(float)(h-1));
    int i=(int)x,j=(int)y,k=imin(i+1,w-1),l=imin(j+1,h-1);
    float a=x-i,b=y-j;
    return (1-b)*(g[j*w+i]*(1-a)+g[j*w+k]*a)+b*(g[l*w+i]*(1-a)+g[l*w+k]*a);
}
static void box(const float *in,float *tmp,float *out,int w,int h,int radius){
    float div=1.f/(float)(2*radius+1);
    for(int y=0;y<h;y++){
        const float *p=in+y*w;float *t=tmp+y*w;
        float v=(radius+1)*p[0];
        for(int j=1;j<=radius;j++)v+=p[imin(j,w-1)];
        for(int x=0;x<w;x++){
            t[x]=v*div;
            v+=p[imin(x+radius+1,w-1)]-p[imax(x-radius,0)];
        }
    }
    for(int x=0;x<w;x++){
        float v=(radius+1)*tmp[x];
        for(int j=1;j<=radius;j++)v+=tmp[imin(j,h-1)*w+x];
        for(int y=0;y<h;y++){
            out[y*w+x]=v*div;
            v+=tmp[imin(y+radius+1,h-1)*w+x]-tmp[imax(y-radius,0)*w+x];
        }
    }
}
static void smooth(float *in,float *tmp,float *out,int w,int h,int radius){
    box(in,tmp,out,w,h,radius);
    box(out,tmp,in,w,h,radius);
}
static void reduce(const uint8_t *a,float *output,int w,int h,int s,int u,int v){
    for(int y=0;y<v;y++)for(int x=0;x<u;x++){
        int R=imin(w,(x+1)*s),B=imin(h,(y+1)*s),n=0,sum=0;
        for(int b=y*s;b<B;b++)for(int r=x*s;r<R;r++){sum+=a[b*w+r];n++;}
        output[y*u+x]=(float)sum/n;
    }
}
static int flow(const uint8_t *first,const uint8_t *second,int w,int h,float cap,float *outx,float *outy){
    float *previous=NULL;
    int pw=0,ph=0;
    for(int scale=4;scale>=1;scale/=2){
        int u=(w+scale-1)/scale,v=(h+scale-1)/scale;
        size_t n=(size_t)u*v;
        float *data=calloc(n*16,sizeof(float));
        if(!data){free(previous);return 0;}
        float *dx=data,*dy=data+n,*a=data+2*n,*b=data+3*n,*gx=data+4*n,*gy=data+5*n;
        float *raw=data+6*n,*blur=data+7*n,*xx=data+8*n,*xy=data+9*n,*yy=data+10*n,*xd=data+11*n,*yd=data+12*n;
        float *tmp=data+13*n,*aux=data+14*n;
        reduce(first,a,w,h,scale,u,v); reduce(second,b,w,h,scale,u,v);
        smooth(a,tmp,aux,u,v,1);smooth(b,tmp,aux,u,v,1);
        if(previous){
            for(int y=0;y<v;y++)for(int x=0;x<u;x++){
                int i=y*u+x;
                dx[i]=2*linear(previous,pw,ph,x*.5f,y*.5f);
                dy[i]=2*linear(previous+(size_t)pw*ph,pw,ph,x*.5f,y*.5f);
            }
            free(previous);previous=NULL;
        }
        for(int y=0;y<v;y++)for(int x=0;x<u;x++){
            int i=y*u+x;
            gx[i]=.5f*(b[y*u+imin(u-1,x+1)]-b[y*u+imax(0,x-1)]);
            gy[i]=.5f*(b[imin(v-1,y+1)*u+x]-b[imax(0,y-1)*u+x]);
        }
        for(int iteration=0;iteration<6;iteration++){
            for(int y=0;y<v;y++)for(int x=0;x<u;x++){
                int i=y*u+x;float X=x+dx[i],Y=y+dy[i];
                raw[i]=linear(b,u,v,X,Y)-a[i];
                xx[i]=linear(gx,u,v,X,Y);
                yy[i]=linear(gy,u,v,X,Y);
            }
            box(raw,tmp,blur,u,v,4);
            for(size_t i=0;i<n;i++){
                float d=raw[i]-.45f*blur[i],weight=1/(1+fabsf(d)/18);
                float X=xx[i],Y=yy[i];
                xx[i]=weight*X*X;xy[i]=weight*X*Y;yy[i]=weight*Y*Y;
                xd[i]=weight*X*d;yd[i]=weight*Y*d;
            }
            smooth(xx,tmp,aux,u,v,2);smooth(xy,tmp,aux,u,v,2);smooth(yy,tmp,aux,u,v,2);
            smooth(xd,tmp,aux,u,v,2);smooth(yd,tmp,aux,u,v,2);
            for(size_t i=0;i<n;i++){
                float A=xx[i]+.24f,B=xy[i],D=yy[i]+.24f,e=xd[i],f=yd[i];
                float det=fmaxf(.06f,A*D-B*B),keep=ease((det-.08f)/2.5f);
                xd[i]=clip((-D*e+B*f)/det,-2.3f,2.3f)*keep;
                yd[i]=clip((B*e-A*f)/det,-2.3f,2.3f)*keep;
            }
            box(xd,tmp,xx,u,v,1);box(yd,tmp,yy,u,v,1);
            for(size_t i=0;i<n;i++){
                float X=dx[i]+.83f*xx[i],Y=dy[i]+.83f*yy[i];
                float m2=X*X+Y*Y,max=cap/scale;
                if(m2>max*max){float wgt=max/sqrtf(m2);X*=wgt;Y*=wgt;}
                dx[i]=X;dy[i]=Y;
            }
        }
        if(scale==1){
            memcpy(outx,dx,n*sizeof(float));memcpy(outy,dy,n*sizeof(float));
            free(data);
        }else{
            previous=malloc(2*n*sizeof(float));pw=u;ph=v;
            if(!previous){free(data);return 0;}
            memcpy(previous,data,2*n*sizeof(float));
            free(data);
        }
    }
    return 1;
}

EXPORT int pixflow_overlap_v1(int w,int h,float cap,const uint8_t *a,const uint8_t *b,
        const uint8_t *valid,float *dx,float *dy,uint8_t *trusted){
    if(w<30||w>320||h<40||h>12000||(size_t)w*h>1400000||cap<3||cap>48||
       !a||!b||!valid||!dx||!dy||!trusted)return 0;
    size_t n=(size_t)w*h;
    float *mem=malloc(n*10*sizeof(float));
    if(!mem)return 0;
    float *bx=mem,*by=mem+n,*aa=mem+2*n,*bb=mem+3*n,*pre=mem+4*n,*post=mem+5*n;
    float *texture=mem+6*n,*tmp=mem+7*n,*aux=mem+8*n,*win=mem+9*n;
    if(!flow(a,b,w,h,cap,dx,dy)||!flow(b,a,w,h,cap,bx,by)){free(mem);return 0;}
    reduce(a,aa,w,h,1,w,h);reduce(b,bb,w,h,1,w,h);
    box(aa,tmp,pre,w,h,1);box(bb,tmp,post,w,h,1);
    memcpy(aa,pre,n*sizeof(float));memcpy(bb,post,n*sizeof(float));
    for(int y=0;y<h;y++)for(int x=0;x<w;x++){
        int i=y*w+x;float vx=dx[i],vy=dy[i];
        float X=x+vx,Y=y+vy;
        pre[i]=fabsf(aa[i]-bb[i]);post[i]=fabsf(aa[i]-linear(bb,w,h,X,Y));
        float u=fabsf(aa[y*w+imin(x+1,w-1)]-aa[y*w+imax(x-1,0)]);
        float v=fabsf(aa[imin(y+1,h-1)*w+x]-aa[imax(y-1,0)*w+x]);
        texture[i]=u+v;
        // Coordinates retain fully verified crop support. Reject local motion
        // bounded only by the search window and inconsistent round trips.
        float mag=hypotf(vx,vy),fb=hypotf(vx+linear(bx,w,h,X,Y),vy+linear(by,w,h,X,Y));
        int margin=(int)ceilf(mag)+3;
        win[i]=(valid[i]>250&&X>margin&&X<w-margin&&Y>margin&&Y<h-margin)
            ?ease((2.15f-fb)/1.6f)*ease((cap-mag-1.f)/fmaxf(3,cap*.23f))*ease((mag-.8f)/1.3f):0.f;
    }
    smooth(pre,tmp,aux,w,h,2);smooth(post,tmp,aux,w,h,2);smooth(texture,tmp,aux,w,h,2);
    for(size_t i=0;i<n;i++){
        float gain=pre[i]-post[i];
        // Retain the old blend if it is already clean, if there is insufficient
        // real structure, or if local real samples fail to improve agreement.
        win[i]*=ease((gain-.55f)/3.75f)*ease((pre[i]-3)/6.f)
               *ease((texture[i]-1.8f)/5.5f)*ease((24.f-post[i])/18.f)
               *ease((gain-pre[i]*.11f)/2.6f);
    }
    box(win,tmp,aux,w,h,2);
    int count=0;
    for(size_t i=0;i<n;i++){
        float q=(valid[i]>250)?clip(aux[i],0,1):0;
        trusted[i]=(uint8_t)(255*q+.5f);
        if(q>=.30f)count++;
    }
    free(mem);
    return count;
}
