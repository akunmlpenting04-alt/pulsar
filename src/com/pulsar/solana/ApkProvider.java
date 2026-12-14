package com.pulsar.solana;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;

/** Membagikan file pembaruan (cache/upd/pulsar.apk) ke layar pasang Android, hanya-baca. */
public class ApkProvider extends ContentProvider {
    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri u) { return "application/vnd.android.package-archive"; }
    @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws java.io.FileNotFoundException {
        java.io.File f = new java.io.File(new java.io.File(getContext().getCacheDir(), "upd"), "pulsar.apk");
        if (!f.exists()) throw new java.io.FileNotFoundException();
        return ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Cursor query(Uri u, String[] p, String s, String[] a, String o) {
        android.database.MatrixCursor c = new android.database.MatrixCursor(new String[]{"_display_name", "_size"});
        java.io.File f = new java.io.File(new java.io.File(getContext().getCacheDir(), "upd"), "pulsar.apk");
        c.addRow(new Object[]{"pulsar.apk", f.length()}); return c;
    }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
