"""Store build safety tests on throwaway folders. No real data."""
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import build_store  # noqa: E402
from build_parcels import check_source  # noqa: E402


def folder(path: Path, text: str) -> Path:
    path.mkdir()
    (path / "manifest.json").write_text(text)
    return path


def test_swap_replaces_the_old_store_and_leaves_nothing_behind(tmp_path):
    store, new = folder(tmp_path / "store", "old"), folder(tmp_path / "store.tmp", "new")
    build_store.swap(new, store)
    assert (store / "manifest.json").read_text() == "new"
    assert sorted(p.name for p in tmp_path.iterdir()) == ["store"]


def test_swap_works_when_there_is_no_store_yet(tmp_path):
    build_store.swap(folder(tmp_path / "store.tmp", "new"), tmp_path / "store")
    assert (tmp_path / "store/manifest.json").read_text() == "new"


@pytest.mark.parametrize("step", ["import_csvs", "add_points_and_indexes", "report"])
def test_a_failed_build_leaves_the_old_store_untouched(tmp_path, monkeypatch, step):
    store = folder(tmp_path / "store", "old")
    monkeypatch.setattr(build_store, "STORE", store)
    monkeypatch.setattr(build_store, "TMP", tmp_path / "store.tmp")
    monkeypatch.setattr(build_store, "REPORT", tmp_path / "report.json")
    monkeypatch.setattr(build_store, "import_csvs", lambda build, target: folder(target, "new") and {})
    monkeypatch.setattr(build_store, "add_points_and_indexes", lambda target: None)
    monkeypatch.setattr(build_store, "report", lambda build: {})

    def boom(*args):
        raise RuntimeError("stopped on purpose")

    monkeypatch.setattr(build_store, step, boom)
    with pytest.raises(RuntimeError, match="stopped on purpose"):
        build_store.main()
    assert (store / "manifest.json").read_text() == "old"
    assert not (tmp_path / "store.tmp").exists() and not (tmp_path / "report.json").exists()


def test_a_changed_source_file_is_refused_until_its_date_is_updated(tmp_path):
    f = tmp_path / "mprop.csv"
    f.write_text("TAXKEY\n")
    with pytest.raises(ValueError, match="MPROP_DOWNLOADED"):
        check_source(f, "0" * 64)
    import hashlib
    check_source(f, hashlib.sha256(f.read_bytes()).hexdigest())
