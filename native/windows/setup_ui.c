// Unicode NSIS runs as x86 even when installing a Windows x64 application.
// Keep the NSIS wizard, file extraction and cancellation rules in control.
#include <windows.h>
#include <commctrl.h>
#include <uxtheme.h>
#include <shlobj.h>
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
static HFONT body, action, heading, detail, rowTitle;
#define SURFACE RGB(25,26,28)
#define SUBTLE RGB(171,174,181)
#define LEFT_TEXT (DT_SINGLELINE|DT_VCENTER|DT_END_ELLIPSIS)
static int dpi, percent, capacity;
static enum Page page;
static WCHAR *directory, version[64];

BOOL WINAPI DllMain(HINSTANCE instance, DWORD reason, LPVOID reserved) {
    if (reason == DLL_PROCESS_ATTACH) module = instance;
    return TRUE;
}

static UINT_PTR __cdecl lifetime(enum NSPIM event) {
    if (event == NSPIM_UNLOAD) {
        DeleteObject(body);
        DeleteObject(action);
        DeleteObject(heading);
        DeleteObject(detail);
        DeleteObject(rowTitle);
        DeleteObject(brand);
    }
    return 0;
}

static int px(int n) { return MulDiv(n, dpi, 96); }
static RECT box(int x, int y, int w, int h) {
    RECT r = {px(x), px(y), px(x+w), px(y+h)};
    return r;
}

static void fill(HDC dc, RECT r, COLORREF color, int radius) {
    HBRUSH brush = CreateSolidBrush(color);
    HGDIOBJ old = SelectObject(dc, brush), pen = SelectObject(dc, GetStockObject(NULL_PEN));
    RoundRect(dc, r.left, r.top, r.right+1, r.bottom+1, px(radius*2), px(radius*2));
    SelectObject(dc, pen);
    SelectObject(dc, old);
    DeleteObject(brush);
}

static void text(HDC dc, RECT r, LPCWSTR str, HFONT font, COLORREF color, UINT format) {
    HGDIOBJ prev = SelectObject(dc, font);
    SetTextColor(dc, color);
    SetBkMode(dc, TRANSPARENT);
    DrawTextW(dc, str, -1, &r, DT_NOPREFIX | format);
    SelectObject(dc, prev);
}

static void label(HDC dc, int y, LPCWSTR str) {
    text(dc, box(16,y,428,22), str, body, MUTED, DT_SINGLELINE|DT_VCENTER|DT_CENTER);
}

static BOOL busy(void) { return page == PROGRESS || page == REMOVING; }

static void line(HDC dc, int x, int y, int x2, int y2);

static void paintRemoval(HDC dc) {
    fill(dc,box(0,0,510,400),RGB(64,65,68),14);
    fill(dc,box(1,1,508,398),SURFACE,13);
    HDC src = CreateCompatibleDC(dc);
    HGDIOBJ previous = SelectObject(src,brand);
    SetStretchBltMode(dc,HALFTONE);
    SetBrushOrgEx(dc,0,0,NULL);
    StretchBlt(dc,px(19),px(13),px(19),px(14),src,0,0,126,93,SRCCOPY);
    SelectObject(src,previous);
    DeleteDC(src);
    text(dc,box(45,8,250,24),L"Codex PixFlow",detail,RGB(211,212,214),LEFT_TEXT);
    text(dc,box(30,53,450,32),L"卸载 Codex PixFlow",heading,RGB(245,245,245),LEFT_TEXT);
    text(dc,box(30,88,450,23),L"仅清理程序目录。自选目录和手动导出的文件会保留。",body,SUBTLE,LEFT_TEXT);
    fill(dc,box(30,131,450,147),RGB(58,60,63),11);
    BOOL all = IsDlgButtonChecked(frame,DELETE_IMAGES) == BST_CHECKED &&
               IsDlgButtonChecked(frame,DELETE_LIBS) == BST_CHECKED;
    COLORREF hint = all ? RGB(255,186,137) : SUBTLE;
    HPEN pen = CreatePen(PS_SOLID,max(1,px(1)),hint);
    HGDIOBJ old = SelectObject(dc,pen), brush = SelectObject(dc,GetStockObject(NULL_BRUSH));
    Ellipse(dc,px(31),px(296),px(44),px(309));
    line(dc,37,302,37,306);
    line(dc,37,299,37,300);
    SelectObject(dc,brush);
    SelectObject(dc,old);
    DeleteObject(pen);
    text(dc,box(52,290,430,24),all ? L"两项全选还会永久删除工作流草稿和设置。" : L"工作流草稿和设置将保留。",
         detail,hint,LEFT_TEXT);
}

static void paint(HDC dc) {
    if (page == REMOVE) { paintRemoval(dc); return; }
    RECT r = box(0,0,460,294);
    fill(dc, r, BG, 0);
    if (page == LOCATION) {
        text(dc, box(35,49,390,26), L"安装位置", action, RGB(250,250,250), DT_SINGLELINE|DT_VCENTER);
        fill(dc, box(35,90,390,84), RGB(35,35,35), 8);
        text(dc, box(48,103,364,60), directory, body, RGB(220,220,220), DT_WORDBREAK|DT_EDITCONTROL|DT_END_ELLIPSIS);
        return;
    }
    HDC src = CreateCompatibleDC(dc);
    HGDIOBJ prev = SelectObject(src, brand);
    BITMAP info;
    GetObjectW(brand, sizeof(info), &info);
    SetStretchBltMode(dc, HALFTONE);
    SetBrushOrgEx(dc, 0, 0, NULL);
    StretchBlt(dc, px(96), px(71), px(269), px(31), src, 0,0,info.bmWidth,info.bmHeight,SRCCOPY);
    SelectObject(src, prev);
    DeleteDC(src);
    if (busy()) {
        WCHAR msg[64];
        wsprintfW(msg, L"%s   %d%%", page == PROGRESS ? L"正在安装" : L"正在卸载", percent);
        label(dc, 129, msg);
        fill(dc, box(85,186,290,5), RGB(53,53,53), 2);
        if (percent) fill(dc, box(85,186,290*percent/100,5), MINT, 2);
    } else {
        LPCWSTR msg = version;
        if (page == REMOVED) msg = L"已卸载";
        if (page == FINISH) msg = L"安装完成";
        label(dc, 114, msg);
    }
}

static void line(HDC dc, int x, int y, int x2, int y2) {
    MoveToEx(dc,px(x),px(y),NULL);
    LineTo(dc,px(x2),px(y2));
}

static void drawButton(DRAWITEMSTRUCT *item) {
    HDC dc = item->hDC;
    RECT r = item->rcItem;
    WCHAR caption[64];
    GetWindowTextW(item->hwndItem, caption, 64);
    BOOL down = item->itemState & ODS_SELECTED;
    BOOL hot = GetPropW(item->hwndItem,L"hot") != NULL;
    fill(dc,r,page == REMOVE ? SURFACE : BG,0);
    HPEN pen = CreatePen(PS_SOLID, max(1,px(1)), RGB(195,195,195));
    HGDIOBJ old = SelectObject(dc,pen);
    if (item->CtlID == PRIMARY) {
        fill(dc,r,down ? RGB(87,203,174) : hot ? RGB(144,239,214) : MINT,8);
        text(dc,r,caption,page == REMOVE ? rowTitle : action,BG,DT_SINGLELINE|DT_VCENTER|DT_CENTER);
    } else if (item->CtlID == SECONDARY) {
        if (page == REMOVE) {
            fill(dc,r,RGB(67,69,72),8);
            InflateRect(&r,-px(1),-px(1));
            fill(dc,r,hot ? RGB(57,58,61) : RGB(43,44,47),7);
        }
        if (page == INSTALL) {
            r.right -= px(16);
            line(dc,95,15,99,19);
            line(dc,99,19,103,15);
        }
        text(dc,r,caption,body,page == REMOVE ? RGB(236,236,237) : hot ? RGB(255,255,255) : MUTED,DT_SINGLELINE|DT_VCENTER|DT_CENTER);
    } else {
        if (hot) fill(dc,r,item->CtlID == CLOSE_APP ? RGB(196,43,28) : RGB(46,46,46),0);
        if (item->CtlID == MINIMIZE_APP) line(dc,16,17,26,17);
        else {
            line(dc,16,12,26,22);
            line(dc,16,22,26,12);
        }
    }
    SelectObject(dc,old);
    DeleteObject(pen);
    if ((item->itemState & (ODS_FOCUS|ODS_NOFOCUSRECT)) == ODS_FOCUS) {
        InflateRect(&r,-px(4),-px(4));
        DrawFocusRect(dc,&r);
    }
}

// Keep native auto-checkbox semantics, hit testing and keyboard navigation.
static void drawOption(HWND h,HDC dc) {
    // WM_PRINTCLIENT can supply a shared DC without a child clip.
    int saved = SaveDC(dc);
    RECT bounds;
    GetClientRect(h,&bounds);
    IntersectClipRect(dc,0,0,bounds.right,bounds.bottom);
    BOOL image = GetDlgCtrlID(h) == DELETE_IMAGES;
    BOOL checked = SendMessageW(h,BM_GETCHECK,0,0) == BST_CHECKED;
    BOOL hot = GetPropW(h,L"hot") != NULL;
    COLORREF bg = checked ? RGB(32,50,46) : hot ? RGB(43,44,47) : RGB(34,35,37);
    fill(dc,box(0,0,448,72),SURFACE,0);
    fill(dc,box(0,image ? 0 : -73,448,145),bg,10);
    fill(dc,box(17,18,36,36),RGB(38,59,54),9);
    HPEN pen = CreatePen(PS_SOLID,max(1,px(1)),RGB(135,223,199));
    HGDIOBJ prev = SelectObject(dc,pen), brush = SelectObject(dc,GetStockObject(NULL_BRUSH));
    if (image) {
        RoundRect(dc,px(27),px(28),px(44),px(45),px(5),px(5));
        Ellipse(dc,px(30),px(31),px(34),px(35));
        line(dc,27,41,32,36); line(dc,32,36,35,39);
        line(dc,35,39,39,34); line(dc,39,34,43,38);
    } else {
        POINT corners[] = {{px(35),px(27)},{px(43),px(32)},{px(43),px(40)},
                           {px(35),px(45)},{px(27),px(40)},{px(27),px(32)},{px(35),px(27)}};
        Polyline(dc,corners,7);
        line(dc,27,32,35,36); line(dc,35,36,43,32);
        line(dc,35,36,35,45); line(dc,31,30,39,34);
    }
    SelectObject(dc,brush);
    SelectObject(dc,prev);
    DeleteObject(pen);
    text(dc,box(67,14,330,23),image ? L"删除生成的图片" : L"删除依赖",rowTitle,RGB(245,245,245),LEFT_TEXT);
    text(dc,box(67,38,330,20),image ? L"含动图、重构原片和生成记录" : L"含深度模型、风格库和模板缓存",detail,SUBTLE,LEFT_TEXT);
    fill(dc,box(414,27,17,17),checked || hot ? MINT : RGB(139,142,149),5);
    if (checked) {
        pen = CreatePen(PS_SOLID,px(2),RGB(20,62,53));
        prev = SelectObject(dc,pen);
        line(dc,418,35,421,38); line(dc,421,38,427,32);
        SelectObject(dc,prev);
        DeleteObject(pen);
    } else fill(dc,box(415,28,15,15),SURFACE,4);
    if (GetFocus()==h && !(SendMessageW(h,WM_QUERYUISTATE,0,0)&UISF_HIDEFOCUS)) {
        RECT focus = box(409,22,27,27);
        DrawFocusRect(dc,&focus);
    }
    RestoreDC(dc,saved);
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
                            px(31),px(y),px(448),px(y+72)-px(y),frame,(HMENU)(INT_PTR)id,module,NULL);
        SetWindowTheme(h,L"",L"");
        SetWindowSubclass(h,buttonProc,1,0);
        SendMessageW(h,WM_SETFONT,(WPARAM)body,FALSE);
        SendMessageW(h,BM_SETCHECK,BST_UNCHECKED,0);
    }
    ShowWindow(h,SW_SHOW);
}

static void layout(enum Page next) {
    if (next == REMOVE || page == REMOVE) {
        RECT old;
        GetWindowRect(frame,&old);
        int width = px(next == REMOVE ? 510 : 460), height = px(next == REMOVE ? 400 : 294);
        SetWindowRgn(frame,CreateRoundRectRgn(0,0,width+1,height+1,px(26),px(26)),FALSE);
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
    option(DELETE_IMAGES,L"删除生成的图片（含动图、重构原片和生成记录）",132);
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
                RECT area = box(80,120,300,82);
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
        HDC dc = GetDC(frame);
        dpi = GetDeviceCaps(dc,LOGPIXELSX);
        ReleaseDC(frame,dc);
        body = CreateFontW(-px(13),0,0,0,400,0,0,0,DEFAULT_CHARSET,0,0,CLEARTYPE_QUALITY,0,L"Microsoft YaHei UI");
        action = CreateFontW(-px(15),0,0,0,600,0,0,0,DEFAULT_CHARSET,0,0,CLEARTYPE_QUALITY,0,L"Microsoft YaHei UI");
        heading = CreateFontW(-px(22),0,0,0,600,0,0,0,DEFAULT_CHARSET,0,0,CLEARTYPE_QUALITY,0,L"Microsoft YaHei UI");
        detail = CreateFontW(-px(12),0,0,0,400,0,0,0,DEFAULT_CHARSET,0,0,CLEARTYPE_QUALITY,0,L"Microsoft YaHei UI");
        rowTitle = CreateFontW(-px(14),0,0,0,600,0,0,0,DEFAULT_CHARSET,0,0,CLEARTYPE_QUALITY,0,L"Microsoft YaHei UI");
        SetWindowSubclass(frame,wizard,1,0);
        SetWindowLongW(frame,GWL_STYLE,(GetWindowLongW(frame,GWL_STYLE)&~(WS_CAPTION|WS_THICKFRAME|WS_BORDER))|WS_POPUP|WS_MINIMIZEBOX|WS_CLIPCHILDREN);
        SetWindowLongW(frame,GWL_EXSTYLE,GetWindowLongW(frame,GWL_EXSTYLE)&~(WS_EX_DLGMODALFRAME|WS_EX_WINDOWEDGE));
        RECT work;
        SystemParametersInfoW(SPI_GETWORKAREA,0,&work,0);
        int width = px(460), height = px(294);
        SetWindowPos(frame,NULL,(work.left+work.right-width)/2,(work.top+work.bottom-height)/2,
                     width,height,SWP_NOZORDER|SWP_FRAMECHANGED);
        SetWindowRgn(frame,CreateRoundRectRgn(0,0,width+1,height+1,px(24),px(24)),TRUE);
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
