// Unicode NSIS runs as x86 even when installing a Windows x64 application.
// Keep the NSIS wizard, file extraction and cancellation rules in control.
#define COBJMACROS
#include <windows.h>
#include <shlobj.h>
#include <initguid.h>
#include <wincodec.h>
#include <d2d1.h>
#include <dwrite.h>
#include <dwmapi.h>
#include <commctrl.h>
#include <uxtheme.h>
#include <nsis/pluginapi.h>

enum Page { INSTALL, UPDATE, PROGRESS, FINISH, REMOVE, REMOVING, REMOVED, LOCATION };
enum Control { PRIMARY = 3101, SECONDARY, MINIMIZE_APP, CLOSE_APP, DELETE_IMAGES, DELETE_LIBS };
#define BG RGB(23,23,23)
#define MINT RGB(116,228,198)
#define MUTED RGB(172,172,172)

#ifdef RELEASE
#define APP_FOLDER L"Codex PixFlow"
#else
#define APP_FOLDER L"Codex PixFlow Candidate"
#endif

static HMODULE module;
static HWND frame, progress;
static exec_flags_t *flags;
static HBITMAP brand;
#define SURFACE RGB(25,26,28)
#define SUBTLE RGB(171,174,181)
static int dpi, percent, capacity;
static enum Page page;
static WCHAR *directory, version[64];

BOOL WINAPI DllMain(HINSTANCE instance, DWORD reason, LPVOID reserved) {
    if (reason == DLL_PROCESS_ATTACH) module = instance;
    return TRUE;
}

static int px(int n) { return MulDiv(n,dpi,96); }

// NSIS owns the native controls. Paint each DC in logical units so that text,
// icons and borders are rasterized at the monitor's actual pixel density.
static ID2D1Factory *factory;
static IDWriteFactory *fonts;
static ID2D1DCRenderTarget *target;
static ID2D1SolidColorBrush *ink;
static ID2D1Bitmap *logo,*symbol;
static IWICImagingFactory *imaging;
static IDWriteRenderingParams *renderParams;
static BOOL comInitialized;
static IDWriteTextFormat *body,*action,*heading,*detail,*rowTitle,*pathText;
#define DROP(x) do { if (x) { IUnknown_Release((IUnknown*)(x)); (x)=NULL; } } while(0)
static void releaseSurface(void) {
    DROP(symbol); DROP(logo); DROP(ink); DROP(target);
}
static UINT_PTR __cdecl lifetime(enum NSPIM event) {
    if (event == NSPIM_UNLOAD) {
        releaseSurface();
        DROP(body); DROP(action); DROP(heading); DROP(detail); DROP(rowTitle); DROP(pathText);
        DROP(renderParams); DROP(imaging); DROP(fonts); DROP(factory);
        if (comInitialized) CoUninitialize();
        DeleteObject(brand);
    }
    return 0;
}

static void requireUI(BOOL ok) {
    if (ok) return;
    MessageBoxW(frame,L"无法初始化安装界面。请检查 Windows 图形组件后重试。",L"Codex PixFlow",MB_ICONERROR);
    ExitProcess(10);
}

static IDWriteTextFormat *font(float size,int weight) {
    IDWriteTextFormat *f=NULL;
    requireUI(SUCCEEDED(IDWriteFactory_CreateTextFormat(fonts,L"Microsoft YaHei UI",NULL,
        weight,DWRITE_FONT_STYLE_NORMAL,DWRITE_FONT_STRETCH_NORMAL,size,L"zh-CN",&f)));
    IDWriteTextFormat_SetWordWrapping(f,DWRITE_WORD_WRAPPING_NO_WRAP);
    IDWriteTextFormat_SetParagraphAlignment(f,DWRITE_PARAGRAPH_ALIGNMENT_CENTER);
    return f;
}

static void initUI(void) {
    requireUI(SUCCEEDED(D2D1CreateFactory(D2D1_FACTORY_TYPE_SINGLE_THREADED,&IID_ID2D1Factory,NULL,(void**)&factory)));
    requireUI(SUCCEEDED(DWriteCreateFactory(DWRITE_FACTORY_TYPE_SHARED,&IID_IDWriteFactory,(IUnknown**)&fonts)));
    comInitialized=SUCCEEDED(CoInitializeEx(NULL,COINIT_APARTMENTTHREADED));
    requireUI(SUCCEEDED(CoCreateInstance(&CLSID_WICImagingFactory,NULL,CLSCTX_INPROC_SERVER,
        &IID_IWICImagingFactory,(void**)&imaging)));
    requireUI(SUCCEEDED(IDWriteFactory_CreateCustomRenderingParams(fonts,1.8f,0,0,
        DWRITE_PIXEL_GEOMETRY_FLAT,DWRITE_RENDERING_MODE_NATURAL_SYMMETRIC,&renderParams)));
    body=font(13.5f,400); detail=font(13,400); rowTitle=font(15,500);
    heading=font(22,600); action=font(15,600); pathText=font(13,400);
    IDWriteTextFormat_SetWordWrapping(pathText,DWRITE_WORD_WRAPPING_CHARACTER);
}

static D2D1_COLOR_F color(COLORREF c) {
    return (D2D1_COLOR_F){GetRValue(c)/255.f,GetGValue(c)/255.f,GetBValue(c)/255.f,1};
}
static ID2D1Brush *brush(COLORREF c) {
    D2D1_COLOR_F value=color(c);
    ID2D1SolidColorBrush_SetColor(ink,&value);
    return (ID2D1Brush*)ink;
}
static D2D1_RECT_F rect(float x,float y,float w,float h) {
    return (D2D1_RECT_F){x,y,x+w,y+h};
}
static void begin(HWND h,HDC dc,COLORREF bg) {
    RECT r;
    GetClientRect(h,&r);
    if (!target) {
        D2D1_RENDER_TARGET_PROPERTIES props={D2D1_RENDER_TARGET_TYPE_SOFTWARE,
            {DXGI_FORMAT_B8G8R8A8_UNORM,D2D1_ALPHA_MODE_IGNORE},dpi,dpi,0,0};
        requireUI(SUCCEEDED(ID2D1Factory_CreateDCRenderTarget(factory,&props,&target)));
        D2D1_COLOR_F c=color(bg);
        requireUI(SUCCEEDED(ID2D1DCRenderTarget_CreateSolidColorBrush(target,&c,NULL,&ink)));
        ID2D1DCRenderTarget_SetTextRenderingParams(target,renderParams);
        ID2D1DCRenderTarget_SetTextAntialiasMode(target,D2D1_TEXT_ANTIALIAS_MODE_GRAYSCALE);
    }
    requireUI(SUCCEEDED(ID2D1DCRenderTarget_BindDC(target,dc,&r)));
    ID2D1DCRenderTarget_SetDpi(target,(float)dpi,(float)dpi);
    ID2D1DCRenderTarget_BeginDraw(target);
    D2D1_COLOR_F c=color(bg);
    ID2D1DCRenderTarget_Clear(target,&c);
}
static void end(HWND h) {
    HRESULT hr=ID2D1DCRenderTarget_EndDraw(target,NULL,NULL);
    if (hr==D2DERR_RECREATE_TARGET) { releaseSurface(); InvalidateRect(h,NULL,FALSE); }
    else requireUI(SUCCEEDED(hr));
}

static void shape(D2D1_RECT_F r,float radius,COLORREF c,float stroke) {
    D2D1_ROUNDED_RECT rr={r,radius,radius};
    if (stroke) ID2D1DCRenderTarget_DrawRoundedRectangle(target,&rr,brush(c),stroke,NULL);
    else ID2D1DCRenderTarget_FillRoundedRectangle(target,&rr,brush(c));
}
static void line(float x,float y,float u,float v,COLORREF c,float width) {
    D2D1_POINT_2F a={x,y},b={u,v};
    ID2D1DCRenderTarget_DrawLine(target,a,b,brush(c),width,NULL);
}
static void text(D2D1_RECT_F r,LPCWSTR str,IDWriteTextFormat *f,COLORREF c,BOOL center) {
    IDWriteTextFormat_SetTextAlignment(f,center?DWRITE_TEXT_ALIGNMENT_CENTER:DWRITE_TEXT_ALIGNMENT_LEADING);
    ID2D1DCRenderTarget_DrawText(target,str,lstrlenW(str),f,&r,brush(c),D2D1_DRAW_TEXT_OPTIONS_CLIP|D2D1_DRAW_TEXT_OPTIONS_NO_SNAP,DWRITE_MEASURING_MODE_NATURAL);
}
// The baked artwork is 3x. Downsample once with an area filter before
// handing it to Direct2D, whose bilinear sampler loses thin logo strokes.
static void drawBrand(BOOL mark) {
    ID2D1Bitmap **bitmap=mark?&symbol:&logo;
    int w=mark?19:269,h=mark?14:31;
    if (!*bitmap) {
        IWICBitmap *source=NULL;
        IWICBitmapClipper *clip=NULL;
        IWICBitmapScaler *scale=NULL;
        IWICBitmapSource *pixels=NULL;
        WICRect crop={0,0,mark?126:807,93};
        requireUI(SUCCEEDED(IWICImagingFactory_CreateBitmapFromHBITMAP(imaging,brand,NULL,WICBitmapIgnoreAlpha,&source)));
        requireUI(SUCCEEDED(IWICImagingFactory_CreateBitmapClipper(imaging,&clip)));
        requireUI(SUCCEEDED(IWICBitmapClipper_Initialize(clip,(IWICBitmapSource*)source,&crop)));
        requireUI(SUCCEEDED(IWICImagingFactory_CreateBitmapScaler(imaging,&scale)));
        requireUI(SUCCEEDED(IWICBitmapScaler_Initialize(scale,(IWICBitmapSource*)clip,px(w),px(h),WICBitmapInterpolationModeFant)));
        requireUI(SUCCEEDED(WICConvertBitmapSource(&GUID_WICPixelFormat32bppPBGRA,(IWICBitmapSource*)scale,&pixels)));
        requireUI(SUCCEEDED(ID2D1DCRenderTarget_CreateBitmapFromWicBitmap(target,pixels,NULL,bitmap)));
        DROP(pixels); DROP(scale); DROP(clip); DROP(source);
    }
    float unit=96.f/dpi;
    D2D1_RECT_F dst=rect(px(mark?19:96)*unit,px(mark?13:71)*unit,px(w)*unit,px(h)*unit);
    ID2D1DCRenderTarget_DrawBitmap(target,*bitmap,&dst,1,D2D1_BITMAP_INTERPOLATION_MODE_LINEAR,NULL);
}
static BOOL busy(void) { return page == PROGRESS || page == REMOVING; }
static void paintRemoval(void) {
    drawBrand(TRUE);
    text(rect(45,8,250,24),L"Codex PixFlow",detail,RGB(211,212,214),FALSE);
    text(rect(30,52,450,34),L"卸载 Codex PixFlow",heading,RGB(245,245,245),FALSE);
    text(rect(30,88,450,23),L"仅清理程序目录。自选目录和手动导出的文件会保留。",body,SUBTLE,FALSE);
    BOOL all=IsDlgButtonChecked(frame,DELETE_IMAGES)==BST_CHECKED && IsDlgButtonChecked(frame,DELETE_LIBS)==BST_CHECKED;
    COLORREF hint=all?RGB(255,186,137):SUBTLE;
    shape(rect(31.5f,296.5f,12,12),6,hint,1.2f);
    line(37.5f,302,37.5f,306,hint,1.3f);
    shape(rect(36.7f,299.25f,1.6f,1.6f),.8f,hint,0);
    text(rect(52,290,430,24),all?L"两项全选还会永久删除工作流草稿和设置。":L"工作流草稿和设置将保留。",detail,hint,FALSE);
}
static void paint(HDC dc) {
    begin(frame,dc,page==REMOVE?SURFACE:BG);
    if (page==REMOVE) paintRemoval();
    else if (page==LOCATION) {
        text(rect(35,49,390,26),L"安装位置",action,RGB(250,250,250),FALSE);
        shape(rect(35,90,390,84),8,RGB(35,35,35),0);
        text(rect(48,99,364,66),directory,pathText,RGB(220,220,220),FALSE);
    } else {
        drawBrand(FALSE);
        if (busy()) {
            WCHAR msg[64];
            wsprintfW(msg,L"%s   %d%%",page==PROGRESS?L"正在安装":L"正在卸载",percent);
            text(rect(16,129,428,22),msg,body,MUTED,TRUE);
            shape(rect(85,186,290,5),2.5f,RGB(53,53,53),0);
            if (percent) shape(rect(85,186,2.9f*percent,5),2.5f,MINT,0);
        } else text(rect(16,114,428,22),page==REMOVED?L"已卸载":page==FINISH?L"安装完成":version,body,MUTED,TRUE);
    }
    end(frame);
}
static void drawButton(DRAWITEMSTRUCT *item) {
    HWND h=item->hwndItem;
    WCHAR caption[64];
    GetWindowTextW(h,caption,64);
    BOOL hot=GetPropW(h,L"hot")!=NULL;
    BOOL down=item->itemState & ODS_SELECTED;
    float w=item->rcItem.right*96.f/dpi,b=item->rcItem.bottom*96.f/dpi;
    D2D1_RECT_F r=rect(0,0,w,b);
    begin(h,item->hDC,page==REMOVE?SURFACE:BG);
    if (item->CtlID==PRIMARY) {
        shape(r,8,down?RGB(87,203,174):hot?RGB(144,239,214):MINT,0);
        text(r,caption,page==REMOVE?rowTitle:action,RGB(13,48,40),TRUE);
    } else if (item->CtlID==SECONDARY) {
        if (page==REMOVE) {
            shape(r,8,hot?RGB(57,58,61):RGB(43,44,47),0);
            shape(rect(.5f,.5f,w-1,b-1),7.5f,RGB(67,69,72),1);
        }
        if (page==INSTALL) {
            r.right-=16;
            line(95,15,99,19,MUTED,1.4f);
            line(99,19,103,15,MUTED,1.4f);
        }
        text(r,caption,body,hot||page==REMOVE?RGB(236,236,237):MUTED,TRUE);
    } else {
        COLORREF icon=RGB(203,205,208);
        if (hot) shape(r,0,item->CtlID==CLOSE_APP?RGB(196,43,28):RGB(46,46,46),0);
        if (item->CtlID==MINIMIZE_APP) line(16,17.5f,26,17.5f,icon,1);
        else {line(16,12,26,22,icon,1.2f);line(16,22,26,12,icon,1.2f);}
    }
    if ((item->itemState & (ODS_FOCUS|ODS_NOFOCUSRECT))==ODS_FOCUS &&
        !(SendMessageW(h,WM_QUERYUISTATE,0,0)&UISF_HIDEFOCUS))
        shape(rect(3.5f,3.5f,w-7,b-7),5,item->CtlID==PRIMARY?RGB(44,134,114):MINT,1);
    end(h);
}

// Each checkbox draws its own half of the same rounded outline. The shared
// divider belongs to the first row, including at fractional display scales.
static void drawOption(HWND h,HDC dc) {
    BOOL image=GetDlgCtrlID(h)==DELETE_IMAGES;
    BOOL checked=SendMessageW(h,BM_GETCHECK,0,0)==BST_CHECKED;
    BOOL hot=GetPropW(h,L"hot")!=NULL;
    COLORREF bg=checked?RGB(32,50,46):hot?RGB(43,44,47):RGB(34,35,37);
    COLORREF edge=RGB(59,61,65),accent=RGB(135,223,199);
    RECT client;
    GetClientRect(h,&client);
    float w=client.right*96.f/dpi,b=client.bottom*96.f/dpi;
    begin(h,dc,SURFACE);
    shape(rect(0,image?0:b-147,w,147),11,bg,0);
    shape(rect(.5f,image?.5f:b-146.5f,w-1,146),10.5f,edge,1);
    if (image) line(0,b-.5f,w,b-.5f,edge,1);
    shape(rect(18,19,36,36),9,RGB(38,59,54),0);
    if (image) {
        shape(rect(28.5f,29.5f,15,15),2.5f,accent,1.4f);
        shape(rect(31.5f,32.5f,3,3),1.5f,accent,1.3f);
        line(29,41,33,37,accent,1.4f); line(33,37,36,40,accent,1.4f);
        line(36,40,40,35.5f,accent,1.4f); line(40,35.5f,43.5f,39,accent,1.4f);
    } else {
        const float p[][2]={{36,28},{44,32.5f},{44,41.5f},{36,46},{28,41.5f},{28,32.5f},{36,28}};
        for(int i=0;i<6;i++) line(p[i][0],p[i][1],p[i+1][0],p[i+1][1],accent,1.4f);
        line(28,32.5f,36,37,accent,1.4f); line(36,37,44,32.5f,accent,1.4f);
        line(36,37,36,46,accent,1.4f); line(32,30.25f,40,34.75f,accent,1.4f);
    }
    text(rect(68,15,330,23),image?L"删除生成的图片":L"删除依赖",rowTitle,RGB(245,245,245),FALSE);
    text(rect(68,39,330,20),image?L"含动图、重构原片和生成记录":L"含深度模型、风格库和模板缓存",detail,SUBTLE,FALSE);
    if (checked) {
        shape(rect(415,28,17,17),5,MINT,0);
        line(419,36,422.5f,39.5f,BG,1.8f); line(422,39.5f,428,33,BG,1.8f);
    } else {
        shape(rect(415,28,17,17),5,SURFACE,0);
        shape(rect(415.5f,28.5f,16,16),4.5f,hot?MINT:RGB(139,142,149),1);
    }
    if (GetFocus()==h && !(SendMessageW(h,WM_QUERYUISTATE,0,0)&UISF_HIDEFOCUS))
        shape(rect(411.5f,24.5f,24,24),7,MINT,1);
    end(h);
}

static LRESULT CALLBACK buttonProc(HWND hwnd,UINT msg,WPARAM w,LPARAM l,UINT_PTR id,DWORD_PTR ref) {
    if (GetDlgCtrlID(hwnd) == DELETE_IMAGES || GetDlgCtrlID(hwnd) == DELETE_LIBS) {
        if (msg == WM_ERASEBKGND) return 1;
        if (msg == WM_PRINTCLIENT) { drawOption(hwnd,(HDC)w); return 0; }
        if (msg == WM_PAINT) {
            PAINTSTRUCT ps;
            HDC dc = BeginPaint(hwnd,&ps);
            drawOption(hwnd,dc);
            EndPaint(hwnd,&ps);
            return 0;
        }
        if (msg == BM_SETCHECK || msg == WM_SETFOCUS || msg == WM_KILLFOCUS)
            InvalidateRect(hwnd,NULL,FALSE);
    }
    if (msg == WM_MOUSEMOVE && !GetPropW(hwnd,L"hot")) {
        TRACKMOUSEEVENT track = {sizeof(track),TME_LEAVE,hwnd,0};
        TrackMouseEvent(&track);
        SetPropW(hwnd,L"hot",(HANDLE)1);
        InvalidateRect(hwnd,NULL,FALSE);
    } else if (msg == WM_MOUSELEAVE) {
        RemovePropW(hwnd,L"hot");
        InvalidateRect(hwnd,NULL,FALSE);
    }
    return DefSubclassProc(hwnd,msg,w,l);
}

static void button(int id, LPCWSTR caption, int x,int y,int width,int height) {
    HWND h = GetDlgItem(frame,id);
    if (!caption) {
        if (h) ShowWindow(h,SW_HIDE);
        return;
    }
    if (!h) {
        h = CreateWindowExW(0,L"BUTTON",caption,WS_CHILD|WS_TABSTOP|BS_OWNERDRAW,
                            0,0,0,0,frame,(HMENU)(INT_PTR)id,module,NULL);
        SetWindowSubclass(h,buttonProc,1,0);
    }
    SetWindowTextW(h,caption);
    SetWindowPos(h,HWND_TOP,px(x),px(y),px(width),px(height),SWP_SHOWWINDOW|SWP_NOACTIVATE);
    InvalidateRect(h,NULL,FALSE);
}

static void option(int id, LPCWSTR caption, int y) {
    HWND h = GetDlgItem(frame,id);
    if (page != REMOVE) {
        if (h) ShowWindow(h, SW_HIDE);
        return;
    }
    if (!h) {
        h = CreateWindowExW(0,L"BUTTON",caption,WS_CHILD|WS_TABSTOP|BS_AUTOCHECKBOX,
                            px(30),px(y),px(480)-px(30),px(id==DELETE_IMAGES?205:278)-px(y),frame,(HMENU)(INT_PTR)id,module,NULL);
        SetWindowTheme(h,L"",L"");
        SetWindowSubclass(h,buttonProc,1,0);
        SendMessageW(h,BM_SETCHECK,BST_UNCHECKED,0);
    }
    ShowWindow(h,SW_SHOW);
}

static void layout(enum Page next) {
    if (next == REMOVE || page == REMOVE) {
        RECT old;
        GetWindowRect(frame,&old);
        int width = px(next == REMOVE ? 510 : 460), height = px(next == REMOVE ? 400 : 294);

        SetWindowPos(frame,NULL,(old.left+old.right-width)/2,(old.top+old.bottom-height)/2,
                     width,height,SWP_NOZORDER|SWP_NOACTIVATE);
    }
    page = next;
    LPCWSTR primary = NULL, secondary = NULL;
    switch (page) {
    case INSTALL: primary=L"立即安装"; secondary=L"安装位置"; break;
    case UPDATE: primary=L"更新安装"; break;
    case FINISH: primary=L"启动应用"; secondary=L"关闭"; break;
    case REMOVE: primary=L"确认卸载"; secondary=L"取消"; break;
    case REMOVED: primary=L"完成"; break;
    case LOCATION: primary=L"确定"; secondary=L"更改位置"; break;
    default: break;
    }
    option(DELETE_IMAGES,L"删除生成的图片（含动图、重构原片和生成记录）",131);
    option(DELETE_LIBS,L"删除依赖（含深度模型、风格库和模板缓存）",205);
    if (page == REMOVE) {
        button(PRIMARY,primary,376,336,104,38);
        button(SECONDARY,secondary,289,336,77,38);
    } else {
        button(PRIMARY,primary,126,188,208,42);
        button(SECONDARY,secondary,166,238,128,32);
    }
    int right = page == REMOVE ? 509 : 459;
    button(MINIMIZE_APP,L"最小化",right-84,1,42,34);
    button(CLOSE_APP,busy() ? NULL : L"关闭",right-42,1,42,34);
    if (primary) SetFocus(GetDlgItem(frame,PRIMARY));
    InvalidateRect(frame,NULL,FALSE);
}

static void browse(void) {
    BROWSEINFOW bi = {0};
    bi.hwndOwner = frame;
    bi.lpszTitle = L"选择安装位置，程序将自动创建 " APP_FOLDER L" 文件夹";
    bi.ulFlags = BIF_RETURNONLYFSDIRS|BIF_NEWDIALOGSTYLE;
    PIDLIST_ABSOLUTE folder = SHBrowseForFolderW(&bi);
    if (!folder) return;
    WCHAR path[MAX_PATH];
    if (SHGetPathFromIDListW(folder,path)) {
        LPCWSTR suffix = APP_FOLDER;
        int n = lstrlenW(path);
        if (n && n+1+lstrlenW(suffix) < min(145,capacity)) {
            lstrcpyW(directory,path);
            if (path[n-1] != L'\\') lstrcatW(directory,L"\\");
            lstrcatW(directory,suffix);
            InvalidateRect(frame,NULL,FALSE);
        } else MessageBoxW(frame,L"路径太长，请选择更短的安装位置。",L"安装位置",MB_ICONWARNING);
    }
    CoTaskMemFree(folder);
}

static void command(int id) {
    if (id == MINIMIZE_APP) { ShowWindow(frame,SW_MINIMIZE); return; }
    if (busy()) return;
    if (id == PRIMARY && page == LOCATION) { layout(INSTALL); return; }
    if (id == SECONDARY && page == LOCATION) { browse(); return; }
    if (id == SECONDARY && page == INSTALL) { layout(LOCATION); return; }
    if (id == PRIMARY) {
        PostMessageW(frame,WM_COMMAND,MAKEWPARAM(IDOK,BN_CLICKED),(LPARAM)GetDlgItem(frame,IDOK));
    } else PostMessageW(frame,WM_CLOSE,0,0);
}

static LRESULT CALLBACK wizard(HWND h,UINT msg,WPARAM w,LPARAM l,UINT_PTR id,DWORD_PTR ref) {
    switch (msg) {
    case WM_ERASEBKGND: return 1;
    case WM_PAINT: {
        PAINTSTRUCT ps;
        HDC dc = BeginPaint(h,&ps);
        paint(dc);
        EndPaint(h,&ps);
        return 0;
    }
    case WM_PRINTCLIENT: paint((HDC)w); return 0;
    case WM_LBUTTONDOWN:
        ReleaseCapture();
        return SendMessageW(h,WM_NCLBUTTONDOWN,HTCAPTION,GetMessagePos());
    case WM_DRAWITEM:
        if (w >= PRIMARY && w <= CLOSE_APP) { drawButton((DRAWITEMSTRUCT*)l); return TRUE; }
        break;
    case WM_COMMAND:
        if (LOWORD(w) == DELETE_IMAGES || LOWORD(w) == DELETE_LIBS) {
            InvalidateRect(h,NULL,FALSE);
            return 0;
        }
        if (LOWORD(w) >= PRIMARY && LOWORD(w) <= CLOSE_APP) {
            if (HIWORD(w)==BN_CLICKED) command(LOWORD(w));
            return 0;
        }
        if (page == LOCATION && LOWORD(w)==IDOK) { layout(INSTALL); return 0; }
        if (page == LOCATION && LOWORD(w)==IDCANCEL) { layout(INSTALL); return 0; }
        break;
    case WM_TIMER:
        if (w == 3100 && busy()) {
            // A section Abort leaves NSIS on the files page after the error
            // message. Use its normal close path once the worker has stopped.
            if (flags->abort) {
                PostMessageW(h,WM_CLOSE,0,0);
                return 0;
            }
            int limit = SendMessageW(progress,PBM_GETRANGE,FALSE,0);
            int pos = SendMessageW(progress,PBM_GETPOS,0,0);
            int value = limit > 0 ? MulDiv(pos,100,limit) : 0;
            if (value != percent) {
                percent = min(100,max(0,value));
                RECT area = {px(80),px(120),px(380),px(202)};
                InvalidateRect(h,&area,FALSE);
            }
            return 0;
        }
        break;
    case WM_NCDESTROY:
        KillTimer(h,3100);
        RemoveWindowSubclass(h,wizard,id);
        break;
    }
    return DefSubclassProc(h,msg,w,l);
}

// $0 page, $1 NSIS dialog HWND, $2 version, $3 bitmap. No external runtime.
__declspec(dllexport) void Show(HWND parent,int size,LPWSTR vars,stack_t **stack,extra_parameters *extra) {
    enum Page next = vars[0]-L'0';
    HWND panel = (HWND)(INT_PTR)_wtoi(vars+size);
    if (!frame) {
        extra->RegisterPluginCallback(module,lifetime);
        frame = parent;
        flags = extra->exec_flags;
        capacity = size;
        directory = vars+size*INST_INSTDIR;
        lstrcpynW(version,vars+size*2,64);
        brand = LoadImageW(NULL,vars+size*3,IMAGE_BITMAP,0,0,LR_LOADFROMFILE|LR_CREATEDIBSECTION);
        dpi = GetDpiForWindow(frame);
        initUI();
        SetWindowSubclass(frame,wizard,1,0);
        SetWindowLongW(frame,GWL_STYLE,(GetWindowLongW(frame,GWL_STYLE)&~(WS_CAPTION|WS_THICKFRAME|WS_BORDER))|WS_POPUP|WS_MINIMIZEBOX|WS_CLIPCHILDREN);
        SetWindowLongW(frame,GWL_EXSTYLE,GetWindowLongW(frame,GWL_EXSTYLE)&~(WS_EX_DLGMODALFRAME|WS_EX_WINDOWEDGE));
        RECT work;
        SystemParametersInfoW(SPI_GETWORKAREA,0,&work,0);
        int width = px(460), height = px(294);
        SetWindowPos(frame,NULL,(work.left+work.right-width)/2,(work.top+work.bottom-height)/2,
                     width,height,SWP_NOZORDER|SWP_FRAMECHANGED);
        DWORD rounded = 2; // DWMWCP_ROUND on Windows 11.
        DwmSetWindowAttribute(frame,33,&rounded,sizeof(rounded));
        COLORREF border = RGB(64,65,68);
        DwmSetWindowAttribute(frame,34,&border,sizeof(border));
    }
    // NSIS still drives its original pages and progress control off screen.
    for (HWND child = GetWindow(frame,GW_CHILD); child; child = GetWindow(child,GW_HWNDNEXT)) {
        int cid = GetDlgCtrlID(child);
        if (cid >= PRIMARY && cid <= DELETE_LIBS) continue;
        SetWindowRgn(child,CreateRectRgn(0,0,0,0),FALSE);
        if (child != panel) ShowWindow(child,SW_HIDE);
    }
    KillTimer(frame,3100);
    layout(next);
    if (busy()) {
        progress = GetDlgItem(panel,1004);
        percent = 0;
        SetTimer(frame,3100,40,NULL);
    }
}
