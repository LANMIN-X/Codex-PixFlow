.PHONY: help mac mac-setup mac-dmg windows windows-setup windows-candidate verify-desktop
help:
	@echo "make mac | make mac-setup | make mac-dmg | make windows | make windows-setup | make windows-candidate | make verify-desktop | make resources | make nodes | make workflows | make styles"
mac:
	bash native/build.sh
mac-setup:
	bash native/mac-release.sh
mac-dmg:
	bash native/mac-dmg.sh
windows:
	python3 -B native/windows/build.py
windows-setup:
	python3 -B native/windows/build.py --release
windows-candidate:
	python3 -B native/windows/build.py --candidate-setup
verify-desktop:
	python3 -B native/package_resources.py verify
	codesign --verify --deep --strict "dist/Codex PixFlow.app"

.PHONY: resources nodes workflows styles
resources nodes workflows styles:
	python3 -B native/build_resources.py $@
