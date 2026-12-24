.PHONY: help mac windows windows-setup verify-desktop
help:
	@echo "make mac | make windows | make windows-setup | make verify-desktop"
mac:
	bash native/build.sh
windows:
	python3 -B native/windows/build.py
windows-setup:
	PIXF_CANDIDATE=1 python3 -B native/windows/build.py
	python3 -B native/windows/installer.py
verify-desktop:
	python3 -B native/package_resources.py verify
	codesign --verify --deep --strict "dist/Codex PixFlow.app"
