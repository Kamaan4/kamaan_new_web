# PyInstaller spec — build: pyinstaller activity-tracker.spec

from PyInstaller.utils.hooks import collect_all

block_cipher = None

ct_datas, ct_binaries, ct_hidden = collect_all("customtkinter")

a = Analysis(
    ['main.py'],
    pathex=[],
    binaries=ct_binaries,
    datas=ct_datas,
    hiddenimports=[
        'customtkinter',
        'pynput',
        'psutil',
        'requests',
        'keyring',
        'google_auth_oauthlib',
        'google.oauth2',
        'PIL',
        'mss',
        'sqlite3',
    ] + ct_hidden,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    cipher=block_cipher,
    noarchive=False,
)

pyz = PYZ(a.pure, a.zipped_data, cipher=block_cipher)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.zipfiles,
    a.datas,
    [],
    name='ActivityTracker',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)
