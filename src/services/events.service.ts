
import { supabase } from "../lib/supabase";
import { getCurrentAdmin } from "./admin.service";

/* =========================================================
   TYPES
========================================================= */

export type EventCategory =
    | "contest"
    | "collaboration"
    | "convention"
    | "community"
    | "other";

export type EventPublication =
    | "draft"
    | "published";

export interface EventLink {
    id: string;
    event_id: string;
    label: string;
    url: string;
    sort_order: number;
}

export interface EventMedia {
    id: string;
    event_id: string;
    image_url: string;
    caption: string | null;
    sort_order: number;
}

export interface CouaxiaEvent {
    id: string;
    title: string;
    slug: string;
    category: EventCategory;
    start_date: string;
    end_date: string | null;
    description: string | null;
    personal_message: string | null;
    result: string | null;
    cover_image: string | null;
    publication: EventPublication;
    created_at: string;
    updated_at: string;
    links: EventLink[];
    images: EventMedia[];
}

export interface EventLinkInput {
    label: string;
    url: string;
}

export interface EventMediaInput {
    image_url: string;
    caption?: string | null;
}

export interface EventPayload {
    title: string;
    category: EventCategory;
    start_date: string;
    end_date?: string | null;
    description?: string | null;
    personal_message?: string | null;
    result?: string | null;
    cover_image?: string | null;
    publication: EventPublication;
    links: EventLinkInput[];
    images: EventMediaInput[];
}

/* =========================================================
   CONFIGURATION
========================================================= */

const EVENT_BUCKET = "event-images";

const EVENT_COLUMNS = `
    id,
    title,
    slug,
    category,
    start_date,
    end_date,
    description,
    personal_message,
    result,
    cover_image,
    publication,
    created_at,
    updated_at
`;

/* =========================================================
   ADMIN CHECK
========================================================= */

async function requireEventsAdmin(): Promise<void> {
    const admin = await getCurrentAdmin();

    if (!admin) {
        throw new Error(
            "Accès administrateur requis."
        );
    }
}

/* =========================================================
   HELPERS
========================================================= */

function slugify(value: string): string {
    return value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

function makeEventSlug(
    title: string,
    date: string
): string {
    return `${slugify(title)}-${date.slice(0, 4)}-${crypto.randomUUID().slice(0, 8)}`;
}

function normalizeUrl(value: string): string {
    const url = new URL(value.trim());

    if (
        url.protocol !== "https:" &&
        url.protocol !== "http:"
    ) {
        throw new Error(
            "Seules les URL HTTP et HTTPS sont autorisées."
        );
    }

    return url.toString();
}

function validatePayload(payload: EventPayload) {
    if (!payload.title.trim()) {
        throw new Error(
            "Le titre est obligatoire."
        );
    }

    if (!payload.start_date) {
        throw new Error(
            "La date de début est obligatoire."
        );
    }

    if (
        payload.end_date &&
        payload.end_date < payload.start_date
    ) {
        throw new Error(
            "La date de fin est invalide."
        );
    }

    for (const link of payload.links) {
        if (!link.label.trim()) {
            throw new Error(
                "Chaque lien doit avoir un nom."
            );
        }

        normalizeUrl(link.url);
    }

    if (payload.cover_image) {
        normalizeUrl(payload.cover_image);
    }

    for (const image of payload.images) {
        normalizeUrl(image.image_url);
    }
}

function eventDatabasePayload(payload: EventPayload) {
    return {
        title: payload.title.trim(),
        category: payload.category,
        start_date: payload.start_date,
        end_date: payload.end_date || null,
        description: payload.description || null,
        personal_message:
            payload.personal_message || null,
        result: payload.result || null,
        cover_image: payload.cover_image || null,
        publication: payload.publication
    };
}

/* =========================================================
   LOAD EVENT RELATIONS
========================================================= */

async function attachRelations(
    rows: Array<Record<string, any>>
): Promise<CouaxiaEvent[]> {
    if (rows.length === 0) {
        return [];
    }

    const ids = rows.map(row => String(row.id));

    const [linksResult, mediaResult] =
        await Promise.all([
            supabase
                .from("event_links")
                .select("*")
                .in("event_id", ids)
                .order("sort_order", {
                    ascending: true
                }),

            supabase
                .from("event_media")
                .select("*")
                .in("event_id", ids)
                .order("sort_order", {
                    ascending: true
                })
        ]);

    if (linksResult.error) {
        throw linksResult.error;
    }

    if (mediaResult.error) {
        throw mediaResult.error;
    }

    return rows.map(row => ({
        ...row,
        links: (linksResult.data ?? []).filter(
            link => link.event_id === row.id
        ),
        images: (mediaResult.data ?? []).filter(
            image => image.event_id === row.id
        )
    })) as CouaxiaEvent[];
}

/* =========================================================
   ADMIN - GET ALL
========================================================= */

export async function getAdminEvents():
    Promise<CouaxiaEvent[]> {

    await requireEventsAdmin();

    const { data, error } = await supabase
        .from("events")
        .select(EVENT_COLUMNS)
        .order("start_date", {
            ascending: false
        });

    if (error) {
        throw error;
    }

    return attachRelations(data ?? []);
}

/* =========================================================
   PUBLIC - GET PUBLISHED
========================================================= */

export async function getPublishedEvents():
    Promise<CouaxiaEvent[]> {

    const { data, error } = await supabase
        .from("events")
        .select(EVENT_COLUMNS)
        .eq("publication", "published")
        .order("start_date", {
            ascending: false
        });

    if (error) {
        throw error;
    }

    return attachRelations(data ?? []);
}

/* =========================================================
   PUBLIC - GET ONE
========================================================= */

export async function getPublishedEventBySlug(
    slug: string
): Promise<CouaxiaEvent | null> {

    const { data, error } = await supabase
        .from("events")
        .select(EVENT_COLUMNS)
        .eq("slug", slug)
        .eq("publication", "published")
        .maybeSingle();

    if (error) {
        throw error;
    }

    if (!data) {
        return null;
    }

    const events = await attachRelations([data]);

    return events[0] ?? null;
}

/* =========================================================
   SAVE LINKS
========================================================= */

async function replaceEventLinks(
    eventId: string,
    links: EventLinkInput[]
): Promise<void> {

    const { error: deleteError } = await supabase
        .from("event_links")
        .delete()
        .eq("event_id", eventId);

    if (deleteError) {
        throw deleteError;
    }

    if (links.length === 0) {
        return;
    }

    const rows = links.map((link, index) => ({
        event_id: eventId,
        label: link.label.trim(),
        url: normalizeUrl(link.url),
        sort_order: index
    }));

    const { error } = await supabase
        .from("event_links")
        .insert(rows);

    if (error) {
        throw error;
    }
}

/* =========================================================
   SAVE MEDIA
========================================================= */

async function replaceEventMedia(
    eventId: string,
    images: EventMediaInput[]
): Promise<void> {

    const { error: deleteError } = await supabase
        .from("event_media")
        .delete()
        .eq("event_id", eventId);

    if (deleteError) {
        throw deleteError;
    }

    if (images.length === 0) {
        return;
    }

    const rows = images.map((image, index) => ({
        event_id: eventId,
        image_url: normalizeUrl(image.image_url),
        caption: image.caption || null,
        sort_order: index
    }));

    const { error } = await supabase
        .from("event_media")
        .insert(rows);

    if (error) {
        throw error;
    }
}

/* =========================================================
   ADMIN - CREATE
========================================================= */

export async function createAdminEvent(
    payload: EventPayload
): Promise<CouaxiaEvent> {

    await requireEventsAdmin();

    validatePayload(payload);

    const { data, error } = await supabase
        .from("events")
        .insert({
            ...eventDatabasePayload(payload),
            slug: makeEventSlug(
                payload.title,
                payload.start_date
            )
        })
        .select(EVENT_COLUMNS)
        .single();

    if (error) {
        throw error;
    }

    try {
        await replaceEventLinks(
            data.id,
            payload.links
        );

        await replaceEventMedia(
            data.id,
            payload.images
        );
    } catch (relationError) {
        // Annule la création de l'événement
        // si ses relations n'ont pas pu être enregistrées.
        const { error: cleanupError } = await supabase
            .from("events")
            .delete()
            .eq("id", data.id);

        if (cleanupError) {
            console.error(
                "Nettoyage événement échoué :",
                cleanupError
            );
        }

        throw relationError;
    }

    const events = await attachRelations([data]);

    return events[0]!;
}

/* =========================================================
   ADMIN - UPDATE
========================================================= */

export async function updateAdminEvent(
    eventId: string,
    payload: EventPayload
): Promise<CouaxiaEvent> {

    await requireEventsAdmin();

    validatePayload(payload);

    const { data, error } = await supabase
        .from("events")
        .update(eventDatabasePayload(payload))
        .eq("id", eventId)
        .select(EVENT_COLUMNS)
        .single();

    if (error) {
        throw error;
    }

    await replaceEventLinks(
        eventId,
        payload.links
    );

    await replaceEventMedia(
        eventId,
        payload.images
    );

    const events = await attachRelations([data]);

    return events[0]!;
}

/* =========================================================
   ADMIN - DELETE
========================================================= */

export async function deleteAdminEvent(
    eventId: string
): Promise<void> {

    await requireEventsAdmin();

    const { error } = await supabase
        .from("events")
        .delete()
        .eq("id", eventId);

    if (error) {
        throw error;
    }
}

/* =========================================================
   ADMIN - PUBLICATION
========================================================= */

export async function setAdminEventPublication(
    eventId: string,
    publication: EventPublication
): Promise<void> {

    await requireEventsAdmin();

    const { error } = await supabase
        .from("events")
        .update({ publication })
        .eq("id", eventId);

    if (error) {
        throw error;
    }
}

/* =========================================================
   STORAGE - UPLOAD
========================================================= */

export async function uploadEventImage(
    file: File
): Promise<string> {

    await requireEventsAdmin();

    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/gif"
    ];

    if (!allowedTypes.includes(file.type)) {
        throw new Error(
            "Format non autorisé. Utilise JPG, PNG, WebP ou GIF."
        );
    }

    if (file.size > 10 * 1024 * 1024) {
        throw new Error(
            "L'image ne doit pas dépasser 10 Mo."
        );
    }

    const extensions: Record<string, string> = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
        "image/gif": "gif"
    };

    const extension = extensions[file.type];

    const filePath =
        `uploads/${crypto.randomUUID()}.${extension}`;

    const { error } = await supabase.storage
        .from(EVENT_BUCKET)
        .upload(filePath, file, {
            cacheControl: "3600",
            upsert: false,
            contentType: file.type
        });

    if (error) {
        throw error;
    }

    const { data } = supabase.storage
        .from(EVENT_BUCKET)
        .getPublicUrl(filePath);

    return data.publicUrl;
}
