# Jomox Librarian: development commands.
# Local settings (folders): config.json, see config.example.json.

PYTHON ?= python3

.PHONY: help app test check serve clean

help:
	@echo "make app      builds and installs the Mac app"
	@echo "make test     runs the tests"
	@echo "make check    checks the syntax (JavaScript, Python, Swift)"
	@echo "make serve    opens the interface in Chrome (development)"
	@echo "make clean    deletes build/"

app:
	$(PYTHON) scripts/build_app.py

test:
	node --test tests/*.test.mjs

check:
	@for f in web/js/*.js; do node --check "$$f" || exit 1; done
	$(PYTHON) -m py_compile scripts/*.py tools/*.py
	swiftc -typecheck macos/main.swift
	@echo "Syntax OK"

serve:
	$(PYTHON) tools/dev_server.py

clean:
	rm -rf build
