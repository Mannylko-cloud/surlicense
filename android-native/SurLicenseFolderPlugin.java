package com.surlicense.app;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.util.Base64;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Native folder access for the Android app.
 * The WebView has no File System Access API, so this plugin lists audio files
 * in a folder picked with the system folder picker, reads them for BPM/key
 * analysis, and renames them in place with the Storage Access Framework.
 */
@CapacitorPlugin(name = "SurLicenseFolder")
public class SurLicenseFolderPlugin extends Plugin {
    private static final int MAX_FILES = 300;
    private static final int MAX_DEPTH = 3;
    private static final int CHUNK_SIZE = 512 * 1024;
    private static final String[] AUDIO_EXT = {
            ".mp3", ".wav", ".m4a", ".aac", ".flac", ".ogg", ".opus", ".wma", ".aiff", ".aif", ".alac"
    };

    private Uri treeUri;

    @PluginMethod
    public void pickFolder(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        startActivityForResult(call, intent, "folderPicked");
    }

    @ActivityCallback
    private void folderPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK) {
            call.reject("Folder selection was cancelled.", "CANCELLED");
            return;
        }
        Intent data = result.getData();
        Uri uri = data != null ? data.getData() : null;
        if (uri == null) {
            call.reject("No folder was selected.");
            return;
        }
        try {
            getContext().getContentResolver().takePersistableUriPermission(
                    uri,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
            );
        } catch (Exception ignored) {
            // Some providers do not allow persistable permissions. Access still works for this session.
        }
        treeUri = uri;
        try {
            JSObject out = new JSObject();
            String folderName = queryDisplayName(uri);
            out.put("folderName", folderName != null ? folderName : "Folder");
            JSArray files = new JSArray();
            String rootDocId = DocumentsContract.getTreeDocumentId(uri);
            collectChildren(rootDocId, 0, files);
            out.put("files", files);
            call.resolve(out);
        } catch (Exception e) {
            call.reject("Could not read this folder: " + e.getMessage());
        }
    }

    private String queryDisplayName(Uri uri) {
        try (Cursor cursor = getContext().getContentResolver().query(
                uri, new String[]{ DocumentsContract.Document.COLUMN_DISPLAY_NAME }, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) return cursor.getString(0);
        } catch (Exception ignored) {
        }
        return null;
    }

    private void collectChildren(String parentDocId, int depth, JSArray out) {
        if (out.length() >= MAX_FILES) return;
        Uri childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, parentDocId);
        String[] projection = {
                DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                DocumentsContract.Document.COLUMN_MIME_TYPE,
                DocumentsContract.Document.COLUMN_SIZE
        };
        List<String> folders = new ArrayList<>();
        try (Cursor cursor = getContext().getContentResolver().query(childrenUri, projection, null, null, null)) {
            if (cursor == null) return;
            while (cursor.moveToNext() && out.length() < MAX_FILES) {
                String docId = cursor.getString(0);
                String name = cursor.getString(1);
                String mime = cursor.getString(2);
                long size = cursor.isNull(3) ? 0 : cursor.getLong(3);
                if (name == null || name.startsWith(".")) continue;
                if (DocumentsContract.Document.MIME_TYPE_DIR.equals(mime)) {
                    if (depth < MAX_DEPTH) folders.add(docId);
                    continue;
                }
                if (!isAudioName(name)) continue;
                try {
                    JSObject file = new JSObject();
                    file.put("uri", DocumentsContract.buildDocumentUriUsingTree(treeUri, docId).toString());
                    file.put("name", name);
                    file.put("size", size);
                    out.put(file);
                } catch (Exception ignored) {
                }
            }
        } catch (Exception ignored) {
        }
        for (String docId : folders) {
            if (out.length() >= MAX_FILES) break;
            collectChildren(docId, depth + 1, out);
        }
    }

    private static boolean isAudioName(String name) {
        String lower = name.toLowerCase(Locale.ROOT);
        for (String ext : AUDIO_EXT) {
            if (lower.endsWith(ext)) return true;
        }
        return false;
    }

    @PluginMethod
    public void readFileChunk(PluginCall call) {
        String uriString = call.getString("uri");
        Long offsetValue = call.getLong("offset");
        Integer lengthValue = call.getInt("length");
        long offset = offsetValue != null ? offsetValue : 0L;
        int length = lengthValue != null ? lengthValue : CHUNK_SIZE;
        if (uriString == null) {
            call.reject("Missing file uri.");
            return;
        }
        if (length <= 0 || length > 4 * 1024 * 1024) length = CHUNK_SIZE;
        try {
            ContentResolver resolver = getContext().getContentResolver();
            byte[] buffer = new byte[length];
            int total = 0;
            try (InputStream in = resolver.openInputStream(Uri.parse(uriString))) {
                if (in == null) {
                    call.reject("Could not open this file.");
                    return;
                }
                long toSkip = offset;
                while (toSkip > 0) {
                    long skipped = in.skip(toSkip);
                    if (skipped <= 0) {
                        if (in.read() < 0) break;
                        skipped = 1;
                    }
                    toSkip -= skipped;
                }
                while (total < length) {
                    int read = in.read(buffer, total, length - total);
                    if (read < 0) break;
                    total += read;
                }
            }
            JSObject out = new JSObject();
            out.put("data", Base64.encodeToString(buffer, 0, total, Base64.NO_WRAP));
            out.put("bytesRead", total);
            call.resolve(out);
        } catch (Exception e) {
            call.reject("Could not read this file: " + e.getMessage());
        }
    }

    @PluginMethod
    public void renameFile(PluginCall call) {
        String uriString = call.getString("uri");
        String newName = call.getString("newName");
        if (uriString == null || newName == null || newName.trim().isEmpty()) {
            call.reject("Missing file name.");
            return;
        }
        newName = newName.replace("/", "-").replace("\\", "-").trim();
        Uri source = Uri.parse(uriString);
        try {
            ContentResolver resolver = getContext().getContentResolver();
            Uri renamed = null;
            try {
                renamed = DocumentsContract.renameDocument(resolver, source, newName);
            } catch (Exception ignored) {
                renamed = null;
            }
            if (renamed == null) {
                renamed = copyAndDelete(resolver, source, newName);
            }
            if (renamed == null) {
                call.reject("This folder does not allow renaming. Try a folder on internal storage.");
                return;
            }
            JSObject out = new JSObject();
            out.put("uri", renamed.toString());
            out.put("name", newName);
            call.resolve(out);
        } catch (Exception e) {
            call.reject("Rename failed: " + e.getMessage());
        }
    }

    /**
     * Fallback for folder providers that do not support rename: copy the file to the new name in
     * the same parent folder, then delete the old file. The copy is removed again when the old
     * file cannot be deleted, so no duplicate file is left in the folder.
     */
    private Uri copyAndDelete(ContentResolver resolver, Uri source, String newName) throws Exception {
        if (treeUri == null) return null;
        String docId = DocumentsContract.getDocumentId(source);
        int slash = docId.lastIndexOf('/');
        // Files directly inside the picked folder have no slash; their parent is the tree root.
        String parentDocId = slash > 0 ? docId.substring(0, slash) : DocumentsContract.getTreeDocumentId(treeUri);
        if (parentDocId == null || parentDocId.isEmpty()) return null;
        String mime = resolver.getType(source);
        if (mime == null || DocumentsContract.Document.MIME_TYPE_DIR.equals(mime)) {
            mime = mimeForName(newName);
        }
        Uri parentUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, parentDocId);
        Uri created = DocumentsContract.createDocument(resolver, parentUri, mime, newName);
        if (created == null) return null;
        try (InputStream in = resolver.openInputStream(source);
             OutputStream out = resolver.openOutputStream(created)) {
            if (in == null || out == null) throw new Exception("Could not copy file.");
            byte[] buffer = new byte[64 * 1024];
            int read;
            while ((read = in.read(buffer)) > 0) out.write(buffer, 0, read);
        } catch (Exception copyError) {
            try {
                DocumentsContract.deleteDocument(resolver, created);
            } catch (Exception ignored) {
            }
            throw copyError;
        }
        try {
            DocumentsContract.deleteDocument(resolver, source);
        } catch (Exception deleteError) {
            // Keep no duplicate: remove the new copy when the old file is still in the folder.
            try {
                DocumentsContract.deleteDocument(resolver, created);
            } catch (Exception ignored) {
            }
            return null;
        }
        return created;
    }

    private static String mimeForName(String name) {
        String lower = name.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".wav")) return "audio/wav";
        if (lower.endsWith(".flac")) return "audio/flac";
        if (lower.endsWith(".ogg") || lower.endsWith(".opus")) return "audio/ogg";
        if (lower.endsWith(".m4a") || lower.endsWith(".aac")) return "audio/mp4";
        return "audio/mpeg";
    }
}
