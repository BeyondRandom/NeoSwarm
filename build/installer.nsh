!macro customWelcomePage
  !define MUI_WELCOMEPAGE_TITLE "Welcome to NeoSwarm"
  !define MUI_WELCOMEPAGE_TEXT "Turn your local Codex projects into a living harbor.$\r$\n$\r$\nSetup installs NeoSwarm for your Windows account, adds its Codex skill and registers the local NeoSwarm MCP server when Codex is available.$\r$\n$\r$\nUse your existing Codex sign-in. No API key is needed. The harbor displays local activity and chat history."
  !insertmacro MUI_PAGE_WELCOME
!macroend

!macro customInstall
  nsExec::ExecToStack /TIMEOUT=30000 'powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$INSTDIR\resources\integrations\Install-Codex.ps1" -Electron "$INSTDIR\NeoSwarm.exe"'
  Pop $0
  Pop $1
  StrCmp $0 "0" done
  DetailPrint "Open resources\SETUP.txt to finish connecting Codex."
  done:
!macroend

!macro customFinishPage
  Function LaunchHarbor
    ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" ""
  FunctionEnd
  !define MUI_FINISHPAGE_TITLE "Your harbor is ready"
  !define MUI_FINISHPAGE_TEXT "Open a local project in Codex to see its workshop appear. Start a fresh Codex chat to use the new integration.$\r$\n$\r$\nIf your projects do not appear, open the connection guide below."
  !define MUI_FINISHPAGE_RUN
  !define MUI_FINISHPAGE_RUN_FUNCTION LaunchHarbor
  !define MUI_FINISHPAGE_RUN_TEXT "Launch NeoSwarm"
  !define MUI_FINISHPAGE_SHOWREADME "$INSTDIR\resources\SETUP.txt"
  !define MUI_FINISHPAGE_SHOWREADME_TEXT "Open the Codex connection guide"
  !define MUI_FINISHPAGE_SHOWREADME_NOTCHECKED
  !insertmacro MUI_PAGE_FINISH
!macroend

!macro customUnInstall
  nsExec::ExecToLog 'powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$INSTDIR\resources\integrations\Install-Codex.ps1" -Electron "$INSTDIR\NeoSwarm.exe" -Remove'
!macroend
