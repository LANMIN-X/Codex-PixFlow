"""Deterministic source/native-coordinate eligibility shared by UI preflight and V7 worker.
Source pixels and actual coded native samples are deliberately separate limits.
No matching is performed on a smaller coordinate grid to get inside these limits.
"""
import math
VERSION='smart-v7.2+focus-b.1'
SOURCE_PIXELS=10_000_000
TILE_PIXELS=1_250_000
TILE_EDGE=1600
RAW_PIXELS=19_000_000
RAW_EDGE=6144
RAW_TOTAL=100_000_000
OUTPUT_PIXELS=32_000_000
OUTPUT_EDGE=12000

def shape_reason(source_size,frame):
    W,H=source_size;x,y,w,h=frame
    if W*H>SOURCE_PIXELS:return '原图超过已验证的 1000 万源像素预算'
    cw=min(W,x+w)-max(0,x);ch=min(H,y+h)-max(0,y)
    if min(cw,ch)<56:return '单块有效源图边长不足 56 像素'
    if max(cw,ch)>TILE_EDGE or cw*ch>TILE_PIXELS:return '单块原尺寸配准超过 1600 边长或 125 万像素预算'
    return None

def actual_reason(frame,returned):
    w,h=frame;rw,rh=returned
    if min(rw,rh,w,h)<=0:return '回片或源裁框尺寸无效'
    if max(rw,rh)>RAW_EDGE or rw*rh>RAW_PIXELS:return '单张原始回片超过安全内存预算'
    if min(abs(rw-rh*w/h),abs(rh-rw*h/w))>1.01:return '回片原生宽高比不匹配，不能锁定真实裁框'
    if min(rw/w,rh/h)<1:return f'回片为 {rw}×{rh}，小于所需原生裁框 {w}×{h}，不放大回片补足细节'
    return None

def output_reason(size,density):
    w,h=(math.floor(v*density) for v in size)
    if w*h>OUTPUT_PIXELS or max(w,h)>OUTPUT_EDGE:return '原生密度输出超过 3200 万像素或 12000 边长，不降采样替代'
    return None
