# makefile

.DEFAULT_GOAL := help

.PHONY: help build publish start storybook setup test

help:
	@echo "Makefile commands:"
	@echo "------------------------------------------------------------"
	@echo "setup       - installs development dependencies"
	@echo "start       - starts storybook at http://localhost:6006"
	@echo "test        - runs Playwright end-to-end tests against storybook"
	@echo "build       - builds the component library in /dist"
	@echo "storybook   - builds storybook static directory in /storybook-static"
	@echo "publish     - builds and deploys storybook to GitHub Pages"
	@echo "------------------------------------------------------------"

build:
	@echo "Building cjs and esm modules in /dist ... 🛠"
	npm run build
	@echo "Done! ✨"
publish:
	@echo "Publish Storybook Documentation... ⚡️ "
	npm run build-storybook
	@echo "Storybook build successfully"
	npm run deploy-storybook
	@echo "Done! ✨"
start:
	@echo "Starting Local Development Environment ... 👏"
	npm run storybook
storybook:
	@echo "Building storybook in /storybook-static..."
	npm run build-storybook
	@echo "Done! ✨"
setup:
	@echo "Installing Dependencies..."
	npm install
	@echo "Done! ✨"
test:
	@echo "Running end-to-end tests against Storybook... 🧪"
	npm run test:e2e
	@echo "Done! ✨"
