
import ImageKit, { toFile } from "@imagekit/nodejs";

/* =========================================================
   ENV
========================================================= */

const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;

if (!privateKey) {
    throw new Error("Clé privée ImageKit manquante.");
}

/* =========================================================
   IMAGEKIT CLIENT
========================================================= */

export const imagekit = new ImageKit({
    privateKey
});

/* =========================================================
   TYPES
========================================================= */

export interface UploadToImageKitOptions {
    file: Buffer | string;
    fileName: string;
    folder?: string;
}

/* =========================================================
   UPLOAD TO IMAGEKIT
========================================================= */

export async function uploadToImageKit(
    options: UploadToImageKitOptions
) {
    const uploadFile =
        typeof options.file === "string"
            ? options.file
            : await toFile(options.file, options.fileName);

    const result = await imagekit.files.upload({
        file: uploadFile,
        fileName: options.fileName,
        folder: options.folder ?? "/artworks",
        useUniqueFileName: true,
        isPrivateFile: false
    });

    return {
        fileId: result.fileId,
        name: result.name,
        url: result.url,
        filePath: result.filePath,
        thumbnailUrl: result.thumbnailUrl,
        size: result.size
    };
}
