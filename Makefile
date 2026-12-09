PY := .venv/bin/python

.PHONY: build test vault

# Rebuild the vault from the checked sheets, then the store from the vault and the city files.
build: vault
	$(PY) scripts/build_parcels.py
	$(PY) scripts/build_permits.py
	$(PY) scripts/build_for_sale.py
	$(PY) scripts/export_law.py
	$(PY) scripts/build_store.py

vault:
	$(PY) scripts/vault_build.py data/review vault
	$(PY) scripts/vault_check.py vault

test:
	.venv/bin/pytest -q
