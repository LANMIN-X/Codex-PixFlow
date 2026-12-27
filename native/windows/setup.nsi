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

!ifdef RELEASE
  !define PRODUCT "Codex PixFlow"
  !define FOLDER "Codex PixFlow"
  !define KEY "CodexPixFlow"
  !define MARKER "windows-release"
!else
  !define PRODUCT "Codex PixFlow 候选版"
  !define FOLDER "Codex PixFlow Candidate"
  !define KEY "PixFlowRuntimeCandidate"
  !define MARKER "runtime-candidate"
!endif
!define APP "Codex PixFlow.exe"
!define ID "Software\Microsoft\Windows\CurrentVersion\Uninstall\${KEY}"
!define WV "Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
!addplugindir /x86-unicode "."

Name "${PRODUCT}"
Caption "安装 Codex PixFlow"
OutFile "PixFlowInstaller.exe"
Icon "pixflow.ico"
UninstallIcon "pixflow.ico"
InstallDir "$LOCALAPPDATA\Programs\${FOLDER}"
BrandingText " "
ShowInstDetails nevershow
ShowUninstDetails nevershow
XPStyle on
SetFont "Microsoft YaHei UI" 9
VIProductVersion "${VERSION}.${WINREV}"
VIAddVersionKey "ProductName" "${PRODUCT}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "FileVersion" "${VERSION}.${WINREV}"
VIAddVersionKey "FileDescription" "Codex PixFlow 安装程序 · ${REV}"
VIAddVersionKey "LegalCopyright" "Codex PixFlow"
Page custom Welcome
Page instfiles "" Progress
Page custom Finish OpenApp
UninstPage custom un.Confirm un.ReadOptions
UninstPage instfiles "" un.Progress
UninstPage custom un.Finish
LoadLanguageFile "${NSISDIR}/Contrib/Language files/SimpChinese.nlf"
Var Panel
Var Existing
Var Stage
Var Previous
Var DeleteImages
Var DeleteLibs

!macro LockSetup PREFIX
Function ${PREFIX}LockSetup
  System::Call 'kernel32::CreateMutexW(p 0, i 0, w "Local\${KEY}Setup")p.r0 ?e'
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
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "请先从系统托盘退出 ${PRODUCT}，再点击重试。" /SD IDCANCEL IDRETRY retry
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

!macro Surface PAGE
  StrCpy $0 "${PAGE}"
  StrCpy $1 $Panel
  StrCpy $2 "${VERSION}   ·   Windows x64"
  StrCpy $3 "$PLUGINSDIR\brand.bmp"
  PixFlowUI::Show /NOUNLOAD
!macroend

!macro InitSurface PREFIX
Function ${PREFIX}.onGUIInit
  InitPluginsDir
  File /oname=$PLUGINSDIR\brand.bmp "brand.bmp"
FunctionEnd
!macroend
!insertmacro InitSurface ""
!insertmacro InitSurface "un"

Function Welcome
  nsDialogs::Create 1018
  Pop $Panel
  ${If} $Existing == ""
    !insertmacro Surface 0
  ${Else}
    !insertmacro Surface 1
  ${EndIf}
  nsDialogs::Show
FunctionEnd

Function Progress
  FindWindow $Panel "#32770" "" $HWNDPARENT
  !insertmacro Surface 2
FunctionEnd

Function Finish
  nsDialogs::Create 1018
  Pop $Panel
  GetDlgItem $0 $HWNDPARENT 2
  EnableWindow $0 1
  !insertmacro Surface 3
  nsDialogs::Show
FunctionEnd

Function un.Confirm
  nsDialogs::Create 1018
  Pop $Panel
  !insertmacro Surface 4
  nsDialogs::Show
FunctionEnd

Function un.ReadOptions
  GetDlgItem $0 $HWNDPARENT 3105
  SendMessage $0 ${BM_GETCHECK} 0 0 $DeleteImages
  GetDlgItem $0 $HWNDPARENT 3106
  SendMessage $0 ${BM_GETCHECK} 0 0 $DeleteLibs
  ${If} $DeleteImages == 1
  ${AndIf} $DeleteLibs == 1
    ; MB_YESNO | MB_ICONWARNING | MB_DEFBUTTON2, default to No.
    System::Call 'user32::MessageBoxW(p $HWNDPARENT, w "确认彻底卸载？程序目录中的生成图片、依赖、工作流草稿和设置都将永久删除。", w "卸载 Codex PixFlow", i 0x134)i.r0'
    StrCmp $0 6 confirmed
    Abort
    confirmed:
  ${EndIf}
FunctionEnd

Function un.Progress
  FindWindow $Panel "#32770" "" $HWNDPARENT
  !insertmacro Surface 5
FunctionEnd

Function un.Finish
  nsDialogs::Create 1018
  Pop $Panel
  !insertmacro Surface 6
  nsDialogs::Show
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
  IfFileExists "$INSTDIR\app\Resources\${MARKER}" 0 invalid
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
  StrCpy $DeleteImages 0
  StrCpy $DeleteLibs 0
  Call un.LockSetup
  SetAutoClose true
  ReadRegStr $Existing HKCU "${ID}" "InstallLocation"
  StrCmp "$Existing\app" "$INSTDIR" 0 invalid
  IfFileExists "$INSTDIR\Resources\${MARKER}" 0 invalid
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
  Call un.CheckClosed
  SetOutPath "$TEMP"
  InitPluginsDir
  ClearErrors
  File /oname=$PLUGINSDIR\PixFlowCleanup.exe "PixFlowCleanup.exe"
  IfErrors cleanupFailed
  ExecWait '"$PLUGINSDIR\PixFlowCleanup.exe" "$INSTDIR" "$DeleteImages" "$DeleteLibs"' $0
  IfErrors cleanupFailed
  StrCmp $0 0 cleaned
  cleanupFailed:
    MessageBox MB_ICONSTOP "未能完成数据清理。请退出程序，检查文件占用、权限和目录链接后重试。" /SD IDOK
    SetErrorLevel 9
    Abort
  cleaned:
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
