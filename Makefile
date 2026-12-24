.PHONY: help mac windows verify-desktop
help:
	@echo "make mac | make windows | make verify-desktop"
mac:
	bash native/build.sh
windows:
	python3 -B native/windows/build.py
verify-desktop:
	python3 -B native/package_resources.py verify
	codesign --verify --deep --strict "dist/Codex PixFlow.app"
