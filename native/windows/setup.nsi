Unicode true
RequestExecutionLevel user
ManifestDPIAware true
ManifestSupportedOS all
SetCompressor /SOLID lzma
SetCompressorDictSize 32
AllowSkipFiles off
CRCCheck force
!include "LogicLib.nsh"
!include "nsDialogs.nsh"
!include "x64.nsh"
!include "remove.nsh"

!define PRODUCT "Codex PixFlow 候选版"
!define APP "Codex PixFlow.exe"
!define ID "Software\Microsoft\Windows\CurrentVersion\Uninstall\PixFlowRuntimeCandidate"
!define WV "Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
!define BG "191A1C"
!define INK "F6F4EF"
!define MUTE "B2B7BA"
!define MINT "7FE7CF"

Name "${PRODUCT}"
Caption "安装 Codex PixFlow"
OutFile "PixFlowInstaller.exe"
Icon "pixflow.ico"
UninstallIcon "pixflow.ico"
InstallDir "$LOCALAPPDATA\Programs\Codex PixFlow Candidate"
BrandingText " "
ShowInstDetails nevershow
ShowUninstDetails nevershow
XPStyle on
SetFont "Microsoft YaHei UI" 9
VIProductVersion "${VERSION}.2"
VIAddVersionKey "ProductName" "${PRODUCT}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "FileVersion" "${VERSION}.2"
VIAddVersionKey "FileDescription" "Codex PixFlow 安装程序 · ${REV}"
VIAddVersionKey "LegalCopyright" "Codex PixFlow"
Page custom Welcome
Page instfiles
Page custom Finish OpenApp
UninstPage uninstConfirm
UninstPage instfiles
LoadLanguageFile "${NSISDIR}/Contrib/Language files/SimpChinese.nlf"
UninstallText "将移除 Codex PixFlow 候选版和快捷方式。工作流、图片和已下载的依赖将保留。"
Var Panel
Var PathLabel
Var Existing
Var Stage
Var Previous
Var Logo
Var Heading
Var Button

!macro LockSetup PREFIX
Function ${PREFIX}LockSetup
  System::Call 'kernel32::CreateMutexW(p 0, i 0, w "Local\PixFlowRuntimeCandidateSetup")p.r0 ?e'
  Pop $1
  ${If} $0 == 0
  ${OrIf} $1 == 183
    MessageBox MB_ICONINFORMATION "已有安装或卸载窗口，请先完成那里的操作。" /SD IDOK
    SetErrorLevel 2
    Abort
  ${EndIf}
  SetShellVarContext current
  SetRegView 32
FunctionEnd

Function ${PREFIX}CheckClosed
  IfFileExists "$INSTDIR\app\${APP}" 0 done
  retry:
  System::Call 'kernel32::CreateFileW(w "$INSTDIR\app\${APP}", i 0x10000, i 0, p 0, i 3, i 0, p 0)p.r0'
  ${If} $0 == -1
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "请先从系统托盘退出 Codex PixFlow 候选版，再点击重试。" /SD IDCANCEL IDRETRY retry
    SetErrorLevel 3
    Abort
  ${EndIf}
  System::Call 'kernel32::CloseHandle(p r0)'
  done:
FunctionEnd
!macroend
!insertmacro LockSetup ""
!insertmacro LockSetup "un."

!macro CheckFolder PATH
  System::Call 'kernel32::GetFileAttributesW(w "${PATH}")i.r7'
  ${If} $7 != -1
    IntOp $7 $7 & 0x400
    ${If} $7 != 0
      MessageBox MB_ICONSTOP "安装目录中有链接，请检查后再试。" /SD IDOK
      SetErrorLevel 6
      Abort
    ${EndIf}
  ${EndIf}
!macroend

Function .onInit
  Call LockSetup
  SetAutoClose true
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "请在支持 x64 应用的 64 位 Windows 上安装。" /SD IDOK
    SetErrorLevel 4
    Abort
  ${EndIf}
  ReadRegStr $Existing HKCU "${ID}" "InstallLocation"
  ${If} $Existing != ""
    StrCpy $INSTDIR $Existing
  ${EndIf}
  checkWebView:
  ReadRegStr $0 HKLM "${WV}" "pv"
  ${If} $0 == ""
  ${OrIf} $0 == "0.0.0.0"
    ReadRegStr $0 HKCU "${WV}" "pv"
    ${If} $0 == ""
    ${OrIf} $0 == "0.0.0.0"
      MessageBox MB_YESNO|MB_ICONQUESTION "需要 Microsoft Edge WebView2 才能启动 PixFlow。现在打开微软官方下载页吗？" /SD IDNO IDNO missing
      ExecShell "open" "https://developer.microsoft.com/microsoft-edge/webview2/#download-section"
      MessageBox MB_RETRYCANCEL "安装 WebView2 后，请点击重试。" IDRETRY checkWebView
      missing:
      SetErrorLevel 5
      Abort
    ${EndIf}
  ${EndIf}
FunctionEnd

Function Browse
  Pop $0
  nsDialogs::SelectFolderDialog "选择安装位置" "$LOCALAPPDATA\Programs"
  Pop $0
  ${If} $0 != "error"
    StrCpy $INSTDIR "$0\Codex PixFlow Candidate"
    ${NSD_SetText} $PathLabel "$INSTDIR"
  ${EndIf}
FunctionEnd

Function Header
  nsDialogs::Create 1018
  Pop $Panel
  SetCtlColors $Panel ${INK} ${BG}
  GetDlgItem $Button $HWNDPARENT 1
  ${NSD_CreateIcon} 12u 13u 28u 28u ""
  Pop $0
  SetCtlColors $0 ${INK} ${BG}
  ${NSD_SetIconFromInstaller} $0 $Logo
  ${NSD_CreateLabel} 42u 10u 235u 20u "Codex PixFlow"
  Pop $0
  CreateFont $1 "Segoe UI" 16 650
  SendMessage $0 ${WM_SETFONT} $1 1
  SetCtlColors $0 ${INK} ${BG}
  ${NSD_CreateLabel} 43u 31u 240u 13u "${VERSION}   ·   Windows x64   ·   候选版"
  Pop $0
  SetCtlColors $0 ${MINT} ${BG}
  ${NSD_CreateLabel} 12u 55u 195u 18u ""
  Pop $Heading
  CreateFont $1 "Microsoft YaHei UI" 11 600
  SendMessage $Heading ${WM_SETFONT} $1 1
  SetCtlColors $Heading ${INK} ${BG}
FunctionEnd

Function Welcome
  Call Header
  ${If} $Existing == ""
    ${NSD_SetText} $Button "立即安装"
    ${NSD_SetText} $Heading "安装到当前用户"
    ${NSD_CreateLink} 219u 56u 62u 15u "更改位置"
    Pop $0
    SetCtlColors $0 ${MINT} ${BG}
    ${NSD_OnClick} $0 Browse
  ${Else}
    ${NSD_SetText} $Button "更新安装"
    ${NSD_SetText} $Heading "更新并保留已有数据"
  ${EndIf}
  ${NSD_CreateLabel} 12u 76u 271u 24u "$INSTDIR"
  Pop $PathLabel
  SetCtlColors $PathLabel ${MUTE} ${BG}
  ${NSD_CreateLabel} 12u 110u 271u 23u "自带 Python。图像功能所需的依赖可在应用内按需下载。"
  Pop $0
  SetCtlColors $0 ${MUTE} ${BG}
  nsDialogs::Show
  ${NSD_FreeIcon} $Logo
FunctionEnd

Function Finish
  Call Header
  ${NSD_SetText} $Button "启动应用"
  ${NSD_SetText} $Heading "安装完成"
  ${NSD_CreateLabel} 12u 78u 268u 34u "可从桌面或开始菜单打开 PixFlow。$\r$\n需要图像功能时，前往「管理内置库」下载依赖。"
  Pop $0
  SetCtlColors $0 ${MUTE} ${BG}
  GetDlgItem $0 $HWNDPARENT 2
  EnableWindow $0 1
  ${NSD_SetText} $0 "关闭"
  GetDlgItem $0 $HWNDPARENT 3
  ShowWindow $0 0
  nsDialogs::Show
  ${NSD_FreeIcon} $Logo
FunctionEnd

Function OpenApp
  SetOutPath "$INSTDIR\app"
  Exec '"$INSTDIR\app\${APP}"'
  IfErrors 0 +2
  MessageBox MB_ICONEXCLAMATION "启动失败，请从桌面重新打开应用。"
FunctionEnd

Section "PixFlow"
  !insertmacro CheckFolder "$INSTDIR"
  StrLen $0 $INSTDIR
  IntCmp $0 145 invalid 0 invalid
  IfFileExists "$INSTDIR\app" 0 new
  StrCmp $Existing "$INSTDIR" 0 invalid
  IfFileExists "$INSTDIR\app\Resources\runtime-candidate" 0 invalid
  !insertmacro CheckTree "$INSTDIR\app"
  Call CheckClosed
  new:
  ClearErrors
  CreateDirectory "$INSTDIR"
  IfErrors failed
  GetTempFileName $Stage "$INSTDIR"
  IfErrors failed
  Delete "$Stage"
  CreateDirectory "$Stage"
  IfErrors failed
  SetOutPath "$Stage"
  SetOverwrite on
  DetailPrint "正在安装 Codex PixFlow…"
  SetDetailsPrint none
  File /r "payload\*"
  SetDetailsPrint both
  IfErrors failed
  WriteUninstaller "$Stage\Uninstall.exe"
  IfErrors failed
  SetOutPath "$INSTDIR"
  IfFileExists "$INSTDIR\app" 0 publish
  GetTempFileName $Previous "$INSTDIR"
  IfErrors failed
  Delete "$Previous"
  Rename "$INSTDIR\app" "$Previous"
  IfErrors failed
  publish:
  Rename "$Stage" "$INSTDIR\app"
  IfErrors rollback
  ClearErrors
  SetOutPath "$INSTDIR\app"
  CreateShortcut "$DESKTOP\${PRODUCT}.lnk" "$INSTDIR\app\${APP}"
  CreateShortcut "$SMPROGRAMS\${PRODUCT}.lnk" "$INSTDIR\app\${APP}"
  WriteRegStr HKCU "${ID}" "DisplayName" "${PRODUCT}"
  WriteRegStr HKCU "${ID}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${ID}" "Publisher" "Codex PixFlow"
  WriteRegStr HKCU "${ID}" "DisplayIcon" "$INSTDIR\app\${APP}"
  WriteRegStr HKCU "${ID}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${ID}" "UninstallString" '"$INSTDIR\app\Uninstall.exe"'
  WriteRegStr HKCU "${ID}" "QuietUninstallString" '"$INSTDIR\app\Uninstall.exe" /S'
  WriteRegDWORD HKCU "${ID}" "EstimatedSize" ${SIZE}
  WriteRegDWORD HKCU "${ID}" "NoModify" 1
  WriteRegDWORD HKCU "${ID}" "NoRepair" 1
  IfErrors registration
  ${If} $Previous != ""
    !insertmacro RemoveFiles "$Previous"
  ${EndIf}
  Goto done
  invalid:
    MessageBox MB_ICONSTOP "安装位置过长或已被其他程序占用，请选择其他位置。" /SD IDOK
    SetErrorLevel 6
    Abort
  registration:
    SetOutPath "$INSTDIR"
    Rename "$INSTDIR\app" "$Stage"
    IfErrors regError
    ${If} $Previous != ""
      Rename "$Previous" "$INSTDIR\app"
    ${Else}
      Delete "$DESKTOP\${PRODUCT}.lnk"
      Delete "$SMPROGRAMS\${PRODUCT}.lnk"
      DeleteRegKey HKCU "${ID}"
    ${EndIf}
    !insertmacro RemoveFiles "$Stage"
    regError:
    MessageBox MB_ICONSTOP "无法创建快捷方式或卸载记录，请检查当前用户的权限。" /SD IDOK
    SetErrorLevel 7
    Abort
  rollback:
    ${If} $Previous != ""
      Rename "$Previous" "$INSTDIR\app"
    ${EndIf}
  failed:
    SetOutPath "$TEMP"
    ${If} $Stage != ""
      !insertmacro RemoveFiles "$Stage"
    ${EndIf}
    MessageBox MB_ICONSTOP "无法写入安装目录，请检查目录权限和磁盘空间。" /SD IDOK
    SetErrorLevel 8
    Abort
  done:
SectionEnd

Function un.onInit
  Call un.LockSetup
  ReadRegStr $Existing HKCU "${ID}" "InstallLocation"
  StrCmp "$Existing\app" "$INSTDIR" 0 invalid
  IfFileExists "$INSTDIR\Resources\runtime-candidate" 0 invalid
  StrCpy $INSTDIR $Existing
  !insertmacro CheckFolder "$INSTDIR"
  !insertmacro CheckTree "$INSTDIR\app"
  Call un.CheckClosed
  Return
  invalid:
  MessageBox MB_ICONSTOP "安装目录与卸载记录不一致，已停止卸载。" /SD IDOK
  SetErrorLevel 6
  Abort
FunctionEnd

Section "Uninstall"
  SetOutPath "$TEMP"
  !insertmacro RemoveFiles "$INSTDIR\app"
  IfFileExists "$INSTDIR\app\${APP}" 0 removed
  MessageBox MB_ICONSTOP "应用文件仍被占用，请退出后重试。" /SD IDOK
  SetErrorLevel 3
  Abort
  removed:
  Delete "$DESKTOP\${PRODUCT}.lnk"
  Delete "$SMPROGRAMS\${PRODUCT}.lnk"
  DeleteRegKey HKCU "${ID}"
  RMDir "$INSTDIR"
SectionEnd
