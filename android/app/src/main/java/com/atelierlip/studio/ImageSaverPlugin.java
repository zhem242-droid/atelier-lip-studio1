package com.atelierlip.studio;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

@CapacitorPlugin(
    name = "ImageSaver",
    permissions = {
        @Permission(alias = "storage", strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE })
    }
)
public class ImageSaverPlugin extends Plugin {

    @PluginMethod
    public void saveImage(PluginCall call) {
        String rawData = call.getString("base64Data");
        if (rawData == null || rawData.isEmpty()) {
            rawData = call.getString("dataUrl");
        }
        if (rawData == null || rawData.isEmpty()) {
            call.reject("Missing image data");
            return;
        }

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            if (getPermissionState("storage") != PermissionState.GRANTED) {
                requestPermissionForAlias("storage", call, "storagePermsCallback");
                return;
            }
        }

        performSave(call);
    }

    @PermissionCallback
    private void storagePermsCallback(PluginCall call) {
        if (getPermissionState("storage") == PermissionState.GRANTED) {
            performSave(call);
        } else {
            call.reject("需要存储权限才能保存试妆图到手机相册");
        }
    }

    private void performSave(PluginCall call) {
        String rawData = call.getString("base64Data");
        if (rawData == null || rawData.isEmpty()) {
            rawData = call.getString("dataUrl");
        }
        if (rawData == null || rawData.isEmpty()) {
            call.reject("Missing image data");
            return;
        }

        String mimeType = call.getString("mimeType", "image/png");
        String base64Payload = rawData;
        if (rawData.startsWith("data:")) {
            int commaIdx = rawData.indexOf(',');
            if (commaIdx > 0) {
                String header = rawData.substring(5, commaIdx);
                int semiIdx = header.indexOf(';');
                if (semiIdx > 0) {
                    mimeType = header.substring(0, semiIdx);
                }
                base64Payload = rawData.substring(commaIdx + 1);
            }
        }

        final byte[] imageBytes;
        try {
            imageBytes = Base64.decode(base64Payload, Base64.DEFAULT);
        } catch (IllegalArgumentException e) {
            call.reject("图片编码解析失败", e);
            return;
        }

        if (imageBytes == null || imageBytes.length == 0) {
            call.reject("导出图片内容为空");
            return;
        }

        String album = sanitizeSegment(call.getString("album", "AtelierLip"));
        if (album.isEmpty()) {
            album = "AtelierLip";
        }
        String ext = "image/jpeg".equalsIgnoreCase(mimeType) ? ".jpg" : ".png";
        String requestedName = call.getString("filename", "atelier-lip-look" + ext);
        String finalFilename = buildUniqueFilename(requestedName, ext);

        Context context = getContext();
        try {
            JSObject result = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                ? saveViaMediaStore(context, imageBytes, finalFilename, mimeType, album)
                : saveLegacyExternal(context, imageBytes, finalFilename, mimeType, album);
            call.resolve(result);
        } catch (Exception e) {
            call.reject("保存到系统相册失败: " + e.getMessage(), e);
        }
    }

    private JSObject saveViaMediaStore(
        Context context,
        byte[] bytes,
        String filename,
        String mimeType,
        String album
    ) throws IOException {
        ContentResolver resolver = context.getContentResolver();
        String relativeDir = Environment.DIRECTORY_PICTURES + File.separator + album;

        ContentValues values = new ContentValues();
        values.put(MediaStore.Images.Media.DISPLAY_NAME, filename);
        values.put(MediaStore.Images.Media.MIME_TYPE, mimeType);
        values.put(MediaStore.Images.Media.RELATIVE_PATH, relativeDir);
        values.put(MediaStore.Images.Media.IS_PENDING, 1);

        Uri uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
        if (uri == null) {
            throw new IOException("MediaStore 未能创建相册文件记录");
        }

        try (OutputStream out = resolver.openOutputStream(uri)) {
            if (out == null) {
                throw new IOException("无法打开相册输出流");
            }
            out.write(bytes);
            out.flush();
        } catch (IOException e) {
            resolver.delete(uri, null, null);
            throw e;
        }

        ContentValues done = new ContentValues();
        done.put(MediaStore.Images.Media.IS_PENDING, 0);
        resolver.update(uri, done, null, null);

        JSObject ret = new JSObject();
        ret.put("saved", true);
        ret.put("filename", filename);
        ret.put("relativePath", "Pictures/" + album + "/" + filename);
        ret.put("uri", uri.toString());
        return ret;
    }

    @SuppressWarnings("deprecation")
    private JSObject saveLegacyExternal(
        Context context,
        byte[] bytes,
        String filename,
        String mimeType,
        String album
    ) throws IOException {
        File picturesDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES);
        File targetDir = new File(picturesDir, album);
        if (!targetDir.exists() && !targetDir.mkdirs()) {
            throw new IOException("无法创建相册目录: " + targetDir.getAbsolutePath());
        }

        File outFile = new File(targetDir, filename);
        try (FileOutputStream fos = new FileOutputStream(outFile)) {
            fos.write(bytes);
            fos.flush();
        }

        MediaScannerConnection.scanFile(
            context,
            new String[] { outFile.getAbsolutePath() },
            new String[] { mimeType },
            null
        );

        JSObject ret = new JSObject();
        ret.put("saved", true);
        ret.put("filename", filename);
        ret.put("relativePath", "Pictures/" + album + "/" + filename);
        ret.put("uri", Uri.fromFile(outFile).toString());
        return ret;
    }

    private String sanitizeSegment(String input) {
        if (input == null) return "";
        return input.replaceAll("[^a-zA-Z0-9._\\-\\u4e00-\\u9fa5]", "_").replaceAll("_+", "_");
    }

    private String buildUniqueFilename(String requested, String fallbackExt) {
        String clean = sanitizeSegment(requested == null ? "" : requested.trim());
        if (clean.isEmpty()) {
            clean = "atelier-lip-look";
        }
        String ext = fallbackExt;
        int dot = clean.lastIndexOf('.');
        String stem = clean;
        if (dot > 0 && dot < clean.length() - 1) {
            String candidateExt = clean.substring(dot).toLowerCase(Locale.US);
            if (".png".equals(candidateExt) || ".jpg".equals(candidateExt) || ".jpeg".equals(candidateExt)) {
                ext = candidateExt;
                stem = clean.substring(0, dot);
            }
        }
        String stamp = new SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(new Date());
        return stem + "_" + stamp + ext;
    }
}
