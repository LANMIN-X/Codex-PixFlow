.PHONY: help mac mac-setup mac-dmg windows windows-setup windows-candidate verify-desktop
export GOTOOLCHAIN := go1.27.5
export GOSUMDB := sum.golang.org
# Keep build intermediates in this checkout, including the initial Go tool build.
packageapp = mkdir -p dist/qa/packaging && export TMPDIR="$$PWD/dist/qa/packaging" && cd native && go run ./cmd/packageapp
help:
	@echo "make mac | make mac-setup | make mac-dmg | make windows | make windows-setup | make windows-candidate | make verify-desktop | make resources | make nodes | make workflows | make styles"
mac:
	bash native/build.sh
mac-setup:
	bash native/mac-release.sh
mac-dmg:
	bash native/mac-dmg.sh
windows:
	$(packageapp) windows
windows-setup:
	$(packageapp) windows --release
windows-candidate:
	$(packageapp) windows --candidate-setup
verify-desktop:
	$(packageapp) verify
	codesign --verify --deep --strict "dist/Codex PixFlow.app"

.PHONY: resources nodes workflows styles
resources nodes workflows styles:
	$(packageapp) $@
