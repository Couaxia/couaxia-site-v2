<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import {
    getAdminEvents,
    createAdminEvent,
    updateAdminEvent,
    deleteAdminEvent,
    setAdminEventPublication,
    uploadEventImage
} from "../../services/events.service";
import type {
    CouaxiaEvent,
    EventPayload,
    EventCategory,
    EventPublication
} from "../../services/events.service";

/* =========================================================
   FORM TYPES (noms utilisés par le template existant)
========================================================= */
interface FormLink { id: string; label: string; url: string; }
interface FormImage { id: string; url: string; caption: string; }
interface EventForm {
    id: string;
    title: string;
    category: EventCategory;
    startDate: string;
    endDate: string;
    description: string;
    personalMessage: string;
    result: string;
    coverImage: string;
    links: FormLink[];
    images: FormImage[];
    publication: EventPublication;
}

const events = ref<CouaxiaEvent[]>([]);
const loading = ref(true);
const saving = ref(false);
const uploadingCover = ref(false);
const uploadingImageId = ref<string | null>(null);
const editing = ref(false);
const showForm = ref(false);
const searchQuery = ref("");
const selectedYear = ref("all");
const selectedStatus = ref("all");
const errorMessage = ref("");
const successMessage = ref("");
const deleteTarget = ref<CouaxiaEvent | null>(null);

function createEmptyEvent(): EventForm {
    return {
        id: "", title: "", category: "contest", startDate: "",
        endDate: "", description: "", personalMessage: "",
        result: "", coverImage: "", links: [], images: [],
        publication: "draft"
    };
}
const form = ref<EventForm>(createEmptyEvent());
const busy = computed(() => saving.value || uploadingCover.value || uploadingImageId.value !== null);

function formatDate(value: string): string {
    if (!value) return "Date non renseignée";
    const date = new Date(`${value}T12:00:00`);
    if (Number.isNaN(date.getTime())) return "Date invalide";
    return new Intl.DateTimeFormat("fr-FR", {
        day: "numeric", month: "long", year: "numeric"
    }).format(date);
}
function getEventYear(event: CouaxiaEvent): string {
    return event.start_date?.slice(0, 4) || "Sans date";
}
function getCategoryLabel(category: EventCategory): string {
    const labels: Record<EventCategory, string> = {
        contest: "Concours", collaboration: "Collaboration",
        convention: "Convention", community: "Communauté", other: "Autre"
    };
    return labels[category];
}
function getCategoryIcon(category: EventCategory): string {
    const icons: Record<EventCategory, string> = {
        contest: "🏆", collaboration: "🤝", convention: "🎪",
        community: "🐙", other: "✨"
    };
    return icons[category];
}
function getEventStatus(event: CouaxiaEvent): string {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");
    const todayKey = `${year}-${month}-${day}`;
    const end = event.end_date || event.start_date;
    if (todayKey < event.start_date) return "À venir";
    if (todayKey > end) return "Terminé";
    return "En cours";
}
function showSuccess(message: string): void {
    successMessage.value = message;
    errorMessage.value = "";
}
function showError(message: string): void {
    errorMessage.value = message;
    successMessage.value = "";
}
function errorText(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

const totalEvents = computed(() => events.value.length);
const publishedEvents = computed(() => events.value.filter(e => e.publication === "published").length);
const draftEvents = computed(() => events.value.filter(e => e.publication === "draft").length);
const upcomingEvents = computed(() => events.value.filter(e => getEventStatus(e) === "À venir").length);
const availableYears = computed(() => [...new Set(events.value.map(getEventYear))].sort((a, b) => b.localeCompare(a)));
const filteredEvents = computed(() => {
    const query = searchQuery.value.trim().toLowerCase();
    return events.value.filter(event => {
        const matchesSearch = !query || event.title.toLowerCase().includes(query)
            || (event.description || "").toLowerCase().includes(query);
        const matchesYear = selectedYear.value === "all" || getEventYear(event) === selectedYear.value;
        const matchesStatus = selectedStatus.value === "all" || event.publication === selectedStatus.value;
        return matchesSearch && matchesYear && matchesStatus;
    }).sort((a, b) => b.start_date.localeCompare(a.start_date) || b.created_at.localeCompare(a.created_at));
});

async function loadEvents(): Promise<void> {
    loading.value = true;
    try {
        events.value = await getAdminEvents();
    } catch (error) {
        console.error("Erreur chargement événements :", error);
        showError(`Impossible de charger les événements : ${errorText(error)}`);
    } finally {
        loading.value = false;
    }
}
function openCreateForm(): void {
    editing.value = false;
    form.value = createEmptyEvent();
    showForm.value = true;
    errorMessage.value = "";
    successMessage.value = "";
}
function openEditForm(event: CouaxiaEvent): void {
    editing.value = true;
    form.value = {
        id: event.id,
        title: event.title,
        category: event.category,
        startDate: event.start_date,
        endDate: event.end_date || "",
        description: event.description || "",
        personalMessage: event.personal_message || "",
        result: event.result || "",
        coverImage: event.cover_image || "",
        publication: event.publication,
        links: event.links.map(link => ({ id: link.id, label: link.label, url: link.url })),
        images: event.images.map(image => ({
            id: image.id, url: image.image_url, caption: image.caption || ""
        }))
    };
    showForm.value = true;
    errorMessage.value = "";
    successMessage.value = "";
}
function closeForm(): void {
    if (busy.value) return;
    showForm.value = false;
    editing.value = false;
}
function validHttpUrl(value: string): boolean {
    try {
        const url = new URL(value);
        return url.protocol === "https:" || url.protocol === "http:";
    } catch { return false; }
}
function validateEvent(): boolean {
    if (!form.value.title.trim()) { showError("Le titre de l'événement est obligatoire."); return false; }
    if (!form.value.startDate) { showError("La date de début est obligatoire."); return false; }
    if (form.value.endDate && form.value.endDate < form.value.startDate) {
        showError("La date de fin ne peut pas être antérieure à la date de début."); return false;
    }
    if (form.value.coverImage && !validHttpUrl(form.value.coverImage)) {
        showError("L'URL de l'affiche est invalide."); return false;
    }
    for (const link of form.value.links) {
        if (!link.label.trim() || !validHttpUrl(link.url)) {
            showError("Chaque lien doit avoir un nom et une URL HTTP(S) valide."); return false;
        }
    }
    for (const image of form.value.images) {
        if (!validHttpUrl(image.url)) {
            showError("Chaque souvenir doit avoir une URL HTTP(S) valide."); return false;
        }
    }
    return true;
}
function toPayload(): EventPayload {
    return {
        title: form.value.title.trim(),
        category: form.value.category,
        start_date: form.value.startDate,
        end_date: form.value.endDate || null,
        description: form.value.description.trim() || null,
        personal_message: form.value.personalMessage.trim() || null,
        result: form.value.result.trim() || null,
        cover_image: form.value.coverImage.trim() || null,
        publication: form.value.publication,
        links: form.value.links.map(link => ({ label: link.label, url: link.url })),
        images: form.value.images.map(image => ({ image_url: image.url, caption: image.caption || null }))
    };
}
async function saveEvent(): Promise<void> {
    if (busy.value || !validateEvent()) return;
    saving.value = true;
    const wasEditing = editing.value;
    try {
        if (wasEditing) {
            await updateAdminEvent(form.value.id, toPayload());
        } else {
            await createAdminEvent(toPayload());
        }
        showForm.value = false;
        editing.value = false;
        await loadEvents();
        showSuccess(wasEditing ? "Événement modifié avec succès." : "Événement enregistré avec succès.");
    } catch (error) {
        console.error("Erreur sauvegarde événement :", error);
        showError(`Impossible d'enregistrer l'événement : ${errorText(error)}`);
    } finally {
        saving.value = false;
    }
}
function addLink(): void {
    form.value.links.push({ id: crypto.randomUUID(), label: "", url: "" });
}
function removeLink(id: string): void {
    form.value.links = form.value.links.filter(link => link.id !== id);
}
function addImage(): void {
    form.value.images.push({ id: crypto.randomUUID(), url: "", caption: "" });
}
function removeImage(id: string): void {
    form.value.images = form.value.images.filter(image => image.id !== id);
}
function moveImage(index: number, direction: number): void {
    const next = index + direction;
    if (next < 0 || next >= form.value.images.length) return;
    const images = [...form.value.images];
    [images[index], images[next]] = [images[next]!, images[index]!];
    form.value.images = images;
}
async function handleCoverUpload(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || uploadingCover.value) return;
    uploadingCover.value = true;
    try {
        form.value.coverImage = await uploadEventImage(file);
        showSuccess("Affiche envoyée dans Supabase Storage.");
    } catch (error) {
        showError(`Impossible d'envoyer l'affiche : ${errorText(error)}`);
    } finally {
        uploadingCover.value = false;
        input.value = "";
    }
}
async function handleGalleryUpload(event: Event, imageId: string): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || uploadingImageId.value) return;
    uploadingImageId.value = imageId;
    try {
        const url = await uploadEventImage(file);
        const image = form.value.images.find(item => item.id === imageId);
        if (image) image.url = url;
        showSuccess("Souvenir envoyé dans Supabase Storage.");
    } catch (error) {
        showError(`Impossible d'envoyer le souvenir : ${errorText(error)}`);
    } finally {
        uploadingImageId.value = null;
        input.value = "";
    }
}
function requestDelete(event: CouaxiaEvent): void { deleteTarget.value = event; }
function cancelDelete(): void { if (!saving.value) deleteTarget.value = null; }
async function confirmDelete(): Promise<void> {
    if (!deleteTarget.value || saving.value) return;
    saving.value = true;
    try {
        await deleteAdminEvent(deleteTarget.value.id);
        deleteTarget.value = null;
        await loadEvents();
        showSuccess("Événement supprimé avec succès.");
    } catch (error) {
        showError(`Impossible de supprimer l'événement : ${errorText(error)}`);
    } finally {
        saving.value = false;
    }
}
async function togglePublication(event: CouaxiaEvent): Promise<void> {
    if (saving.value) return;
    saving.value = true;
    const publication: EventPublication = event.publication === "published" ? "draft" : "published";
    try {
        await setAdminEventPublication(event.id, publication);
        await loadEvents();
        showSuccess(publication === "published" ? "Événement publié." : "Événement passé en brouillon.");
    } catch (error) {
        showError(`Impossible de modifier la publication : ${errorText(error)}`);
    } finally {
        saving.value = false;
    }
}
watch(showForm, isOpen => {
    if (isOpen) window.scrollTo({ top: 0, behavior: "smooth" });
});
onMounted(() => { void loadEvents(); });
</script>

<template>
    <section class="admin-events">

        <!-- =============================================
             HEADER
        ============================================== -->

        <header class="admin-events__header">
            <div>
                <span class="admin-events__eyebrow">
                    🗓️ LES AVENTURES DE COUAXIA
                </span>

                <h2>Gestion des événements</h2>

                <p>
                    Crée tes événements, partage leurs liens
                    et conserve les meilleurs souvenirs
                    de tes aventures VTuber.
                </p>
            </div>

            <button
                type="button"
                class="admin-button admin-button--primary"
                @click="openCreateForm"
            >
                ＋ Nouvel événement
            </button>
        </header>

        <!-- =============================================
             MESSAGES
        ============================================== -->

        <div
            v-if="errorMessage"
            class="admin-message admin-message--error"
            role="alert"
        >
            ⚠️ {{ errorMessage }}
        </div>

        <div
            v-if="successMessage"
            class="admin-message admin-message--success"
            role="status"
        >
            ✓ {{ successMessage }}
        </div>

        <!-- =============================================
             LOADING
        ============================================== -->

        <div
            v-if="loading"
            class="admin-events__empty"
        >
            🐙 Chargement des événements...
        </div>

        <template v-else>

            <!-- =========================================
                 STATS
            ========================================== -->

            <div class="admin-events__stats">
                <article>
                    <span>Événements</span>
                    <strong>{{ totalEvents }}</strong>
                </article>

                <article>
                    <span>Publiés</span>
                    <strong>{{ publishedEvents }}</strong>
                </article>

                <article>
                    <span>Brouillons</span>
                    <strong>{{ draftEvents }}</strong>
                </article>

                <article>
                    <span>À venir</span>
                    <strong>{{ upcomingEvents }}</strong>
                </article>
            </div>

            <!-- =========================================
                 FORM
            ========================================== -->

            <form
                v-if="showForm"
                class="admin-events__form"
                @submit.prevent="saveEvent"
            >
                <div class="admin-events__section-header">
                    <div>
                        <span class="admin-events__eyebrow">
                            ✨ ÉDITEUR
                        </span>

                        <h3>
                            {{
                                editing
                                    ? "Modifier l'événement"
                                    : "Créer un événement"
                            }}
                        </h3>
                    </div>

                    <button
                        type="button"
                        class="admin-button admin-button--secondary"
                        :disabled="busy"
                        @click="closeForm"
                    >
                        ✕ Fermer
                    </button>
                </div>

                <!-- INFORMATIONS -->

                <fieldset class="admin-events__fieldset">
                    <legend>
                        📋 Informations générales
                    </legend>

                    <div class="admin-events__fields">

                        <label>
                            Nom de l'événement *
                            <input
                                v-model="form.title"
                                type="text"
                                required
                                maxlength="150"
                                placeholder="Ex : Smol VT Awards"
                            >
                        </label>

                        <label>
                            Catégorie
                            <select v-model="form.category">
                                <option value="contest">
                                    🏆 Concours
                                </option>

                                <option value="collaboration">
                                    🤝 Collaboration
                                </option>

                                <option value="convention">
                                    🎪 Convention
                                </option>

                                <option value="community">
                                    🐙 Communauté
                                </option>

                                <option value="other">
                                    ✨ Autre
                                </option>
                            </select>
                        </label>

                        <label>
                            Date de début *
                            <input
                                v-model="form.startDate"
                                type="date"
                                required
                            >
                        </label>

                        <label>
                            Date de fin
                            <input
                                v-model="form.endDate"
                                type="date"
                            >
                        </label>

                    </div>

                    <label>
                        Description
                        <textarea
                            v-model="form.description"
                            rows="5"
                            placeholder="Présente l'événement, son organisation et ta participation..."
                        ></textarea>
                    </label>

                    <label>
                        Résultat ou distinction
                        <input
                            v-model="form.result"
                            type="text"
                            placeholder="Ex : Nominée, finaliste, participante..."
                        >
                    </label>
                </fieldset>

                <!-- COVER -->

                <fieldset class="admin-events__fieldset">
                    <legend>
                        🖼️ Affiche principale
                    </legend>

                    <label>
                        Importer une affiche depuis mon PC
                        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif"
                            :disabled="busy" @change="handleCoverUpload">
                        <small v-if="uploadingCover">Envoi de l'affiche en cours...</small>
                    </label>

                    <label>
                        URL de l'image
                        <input
                            v-model="form.coverImage"
                            type="url"
                            placeholder="https://exemple.com/affiche.png"
                        >
                    </label>

                    <div
                        v-if="form.coverImage"
                        class="admin-events__cover-preview"
                    >
                        <img
                            :src="form.coverImage"
                            alt="Aperçu de l'affiche"
                        >
                    </div>
                </fieldset>

                <!-- LINKS -->

                <fieldset class="admin-events__fieldset">
                    <legend>
                        🔗 Liens de l'événement
                    </legend>

                    <p class="admin-events__hint">
                        Ajoute autant de liens que tu souhaites :
                        site officiel, votes, replays, Twitch,
                        YouTube, Discord...
                    </p>

                    <div
                        v-for="(link, index) in form.links"
                        :key="link.id"
                        class="admin-events__repeater"
                    >
                        <div class="admin-events__repeater-title">
                            <strong>
                                Lien {{ index + 1 }}
                            </strong>

                            <button
                                type="button"
                                class="admin-button admin-button--secondary"
                                @click="removeLink(link.id)"
                            >
                                ✕ Supprimer
                            </button>
                        </div>

                        <div class="admin-events__fields">
                            <label>
                                Nom du lien
                                <input
                                    v-model="link.label"
                                    type="text"
                                    placeholder="Ex : Site officiel"
                                >
                            </label>

                            <label>
                                Adresse URL
                                <input
                                    v-model="link.url"
                                    type="url"
                                    placeholder="https://..."
                                >
                            </label>
                        </div>
                    </div>

                    <button
                        type="button"
                        class="admin-button admin-button--secondary"
                        @click="addLink"
                    >
                        ＋ Ajouter un lien
                    </button>
                </fieldset>

                <!-- GALLERY -->

                <fieldset class="admin-events__fieldset">
                    <legend>
                        📸 Galerie de souvenirs
                    </legend>

                    <p class="admin-events__hint">
                        Ajoute tes captures de stream,
                        illustrations et moments mémorables.
                        Tu peux aussi modifier leur ordre.
                    </p>

                    <div
                        v-for="(image, index) in form.images"
                        :key="image.id"
                        class="admin-events__repeater"
                    >
                        <div class="admin-events__repeater-title">
                            <strong>
                                Souvenir {{ index + 1 }}
                            </strong>

                            <div class="admin-events__actions">
                                <button
                                    type="button"
                                    class="admin-button admin-button--secondary"
                                    :disabled="index === 0"
                                    @click="moveImage(index, -1)"
                                >
                                    ↑
                                </button>

                                <button
                                    type="button"
                                    class="admin-button admin-button--secondary"
                                    :disabled="
                                        index === form.images.length - 1
                                    "
                                    @click="moveImage(index, 1)"
                                >
                                    ↓
                                </button>

                                <button
                                    type="button"
                                    class="admin-button admin-button--secondary"
                                    @click="removeImage(image.id)"
                                >
                                    ✕
                                </button>
                            </div>
                        </div>

                        <label>
                            Importer un souvenir depuis mon PC
                            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif"
                                :disabled="busy" @change="handleGalleryUpload($event, image.id)">
                            <small v-if="uploadingImageId === image.id">Envoi du souvenir en cours...</small>
                        </label>

                        <label>
                            URL de l'image
                            <input
                                v-model="image.url"
                                type="url"
                                placeholder="https://..."
                            >
                        </label>

                        <label>
                            Légende
                            <input
                                v-model="image.caption"
                                type="text"
                                placeholder="Ex : Mon passage pendant la cérémonie !"
                            >
                        </label>

                        <div
                            v-if="image.url"
                            class="admin-events__image-preview"
                        >
                            <img
                                :src="image.url"
                                :alt="image.caption || 'Souvenir'"
                                loading="lazy"
                            >
                        </div>
                    </div>

                    <button
                        type="button"
                        class="admin-button admin-button--secondary"
                        @click="addImage"
                    >
                        ＋ Ajouter un souvenir
                    </button>
                </fieldset>

                <!-- PERSONAL MESSAGE -->

                <fieldset class="admin-events__fieldset">
                    <legend>
                        💜 Le mot de Couaxia
                    </legend>

                    <label>
                        Mon expérience
                        <textarea
                            v-model="form.personalMessage"
                            rows="6"
                            placeholder="Raconte ton expérience, tes moments préférés, tes remerciements aux POUP..."
                        ></textarea>
                    </label>
                </fieldset>

                <!-- PUBLICATION -->

                <fieldset class="admin-events__fieldset">
                    <legend>
                        🌐 Publication
                    </legend>

                    <label>
                        Visibilité
                        <select v-model="form.publication">
                            <option value="draft">
                                📝 Brouillon
                            </option>

                            <option value="published">
                                🌍 Publié
                            </option>
                        </select>
                    </label>

                    <p class="admin-events__hint">
                        Les brouillons ne sont pas visibles sur la page publique.
                        Les droits d'accès sont contrôlés par Supabase RLS.
                    </p>
                </fieldset>

                <!-- ACTIONS -->

                <div class="admin-events__form-actions">
                    <button
                        type="button"
                        class="admin-button admin-button--secondary"
                        :disabled="busy"
                        @click="closeForm"
                    >
                        Annuler
                    </button>

                    <button
                        type="submit"
                        class="admin-button admin-button--primary"
                        :disabled="busy"
                    >
                        {{
                            saving
                                ? "Enregistrement..."
                                : editing
                                    ? "💾 Enregistrer les modifications"
                                    : "✨ Créer l'événement"
                        }}
                    </button>
                </div>

            </form>

            <!-- =========================================
                 LIST HEADER
            ========================================== -->

            <div class="admin-events__list-header">
                <div>
                    <h3>Mes événements</h3>

                    <p>
                        {{
                            filteredEvents.length
                        }}
                        événement(s) affiché(s)
                    </p>
                </div>

                <div class="admin-events__filters">
                    <input
                        v-model="searchQuery"
                        type="search"
                        placeholder="Rechercher un événement..."
                        aria-label="Rechercher un événement"
                    >

                    <select
                        v-model="selectedYear"
                        aria-label="Filtrer par année"
                    >
                        <option value="all">
                            Toutes les années
                        </option>

                        <option
                            v-for="year in availableYears"
                            :key="year"
                            :value="year"
                        >
                            {{ year }}
                        </option>
                    </select>

                    <select
                        v-model="selectedStatus"
                        aria-label="Filtrer par publication"
                    >
                        <option value="all">
                            Tous les statuts
                        </option>

                        <option value="published">
                            Publiés
                        </option>

                        <option value="draft">
                            Brouillons
                        </option>
                    </select>
                </div>
            </div>

            <!-- =========================================
                 EMPTY
            ========================================== -->

            <div
                v-if="filteredEvents.length === 0"
                class="admin-events__empty"
            >
                <span>🐙</span>

                <h3>Aucun événement trouvé</h3>

                <p>
                    Crée ton premier événement ou
                    modifie les filtres de recherche.
                </p>
            </div>

            <!-- =========================================
                 EVENTS GRID
            ========================================== -->

            <div
                v-else
                class="admin-events__grid"
            >
                <article
                    v-for="event in filteredEvents"
                    :key="event.id"
                    class="admin-events-card"
                >
                    <div class="admin-events-card__cover">
                        <img
                            v-if="event.cover_image"
                            :src="event.cover_image"
                            :alt="event.title"
                            loading="lazy"
                        >

                        <div
                            v-else
                            class="admin-events-card__placeholder"
                        >
                            {{
                                getCategoryIcon(event.category)
                            }}
                        </div>
                    </div>

                    <div class="admin-events-card__content">

                        <div class="admin-events-card__badges">
                            <span>
                                {{ getCategoryLabel(event.category) }}
                            </span>

                            <span
                                :class="{
                                    'is-published':
                                        event.publication === 'published'
                                }"
                            >
                                {{
                                    event.publication === "published"
                                        ? "Publié"
                                        : "Brouillon"
                                }}
                            </span>
                        </div>

                        <h3>{{ event.title }}</h3>

                        <p class="admin-events-card__date">
                            📅 {{ formatDate(event.start_date) }}
                        </p>

                        <p class="admin-events-card__status">
                            {{ getEventStatus(event) }}
                        </p>

                        <p
                            v-if="event.description"
                            class="admin-events-card__description"
                        >
                            {{ event.description }}
                        </p>

                        <p class="admin-events-card__meta">
                            🔗 {{ event.links.length }} lien(s)
                            ·
                            📸 {{ event.images.length }} souvenir(s)
                        </p>

                        <div class="admin-events-card__actions">
                            <button
                                type="button"
                                class="admin-button admin-button--secondary"
                                @click="openEditForm(event)"
                            >
                                ✏️ Modifier
                            </button>

                            <button
                                type="button"
                                class="admin-button admin-button--secondary"
                                :disabled="saving"
                        @click="togglePublication(event)"
                            >
                                {{
                                    event.publication === "published"
                                        ? "📝 Brouillon"
                                        : "🌍 Publier"
                                }}
                            </button>

                            <button
                                type="button"
                                class="admin-button admin-button--secondary"
                                :disabled="saving"
                        @click="requestDelete(event)"
                            >
                                🗑️ Supprimer
                            </button>
                        </div>
                    </div>
                </article>
            </div>

        </template>

        <!-- =============================================
             DELETE CONFIRMATION
        ============================================== -->

        <div
            v-if="deleteTarget"
            class="admin-events__modal-overlay"
            role="presentation"
        >
            <div
                class="admin-events__modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="delete-event-title"
            >
                <span class="admin-events__modal-icon">
                    🗑️
                </span>

                <h3 id="delete-event-title">
                    Supprimer cet événement ?
                </h3>

                <p>
                    Tu es sur le point de supprimer
                    <strong>
                        {{ deleteTarget.title }}
                    </strong>.
                    Cette action est irréversible.
                </p>

                <div class="admin-events__modal-actions">
                    <button
                        type="button"
                        class="admin-button admin-button--secondary"
                        @click="cancelDelete"
                    >
                        Annuler
                    </button>

                    <button
                        type="button"
                        class="admin-button admin-button--primary"
                        :disabled="saving"
                        @click="confirmDelete"
                    >
                        Confirmer la suppression
                    </button>
                </div>
            </div>
        </div>

    </section>
</template>

<style scoped>
/* =========================================================
   ADMIN EVENTS
========================================================= */

.admin-events {
    display: flex;
    flex-direction: column;
    gap: 28px;
    width: 100%;
    min-width: 0;
}

.admin-events__header,
.admin-events__section-header,
.admin-events__list-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
    flex-wrap: wrap;
}

.admin-events__header h2 {
    margin: 8px 0;
    font-size: clamp(1.5rem, 3vw, 2rem);
}

.admin-events__header p,
.admin-events__list-header p,
.admin-events__hint {
    color: var(--text-muted, #b8a9c7);
    line-height: 1.65;
}

.admin-events__eyebrow {
    color: #e69bdc;
    font-size: 0.75rem;
    font-weight: 800;
    letter-spacing: 0.12em;
}

/* =========================================================
   STATS
========================================================= */

.admin-events__stats {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 14px;
}

.admin-events__stats article {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 20px;
    border: 1px solid rgba(211, 139, 231, 0.2);
    border-radius: 18px;
    background: rgba(45, 23, 64, 0.65);
}

.admin-events__stats span {
    color: #c8b5d5;
    font-size: 0.85rem;
}

.admin-events__stats strong {
    color: #fff;
    font-size: 2rem;
}

/* =========================================================
   FORM
========================================================= */

.admin-events__form {
    display: flex;
    flex-direction: column;
    gap: 24px;
    padding: 24px;
    border: 1px solid rgba(222, 145, 235, 0.25);
    border-radius: 22px;
    background: rgba(29, 14, 45, 0.85);
}

.admin-events__section-header h3 {
    margin: 6px 0 0;
    color: #fff;
}

.admin-events__fieldset {
    display: flex;
    flex-direction: column;
    gap: 18px;
    min-width: 0;
    margin: 0;
    padding: 22px;
    border: 1px solid rgba(210, 151, 231, 0.2);
    border-radius: 18px;
    background: rgba(255, 255, 255, 0.025);
}

.admin-events__fieldset legend {
    padding: 0 10px;
    color: #f2b7eb;
    font-weight: 800;
}

.admin-events__fieldset label {
    display: flex;
    flex-direction: column;
    gap: 8px;
    color: #eadbf2;
    font-size: 0.9rem;
    font-weight: 600;
}

.admin-events__fields {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
}

.admin-events input,
.admin-events select,
.admin-events textarea {
    width: 100%;
    min-width: 0;
    padding: 12px 14px;
    border: 1px solid rgba(220, 174, 235, 0.28);
    border-radius: 12px;
    background: #21142f;
    color: #fff;
    font: inherit;
}

.admin-events textarea {
    resize: vertical;
}

.admin-events input:focus,
.admin-events select:focus,
.admin-events textarea:focus {
    outline: 2px solid #dc8bdf;
    outline-offset: 2px;
}

.admin-events__cover-preview,
.admin-events__image-preview {
    overflow: hidden;
    max-width: 400px;
    border-radius: 14px;
    border: 1px solid rgba(220, 174, 235, 0.25);
}

.admin-events__cover-preview img,
.admin-events__image-preview img {
    display: block;
    width: 100%;
    max-height: 250px;
    object-fit: cover;
}

.admin-events__repeater {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 18px;
    border: 1px solid rgba(220, 174, 235, 0.2);
    border-radius: 16px;
    background: rgba(255, 255, 255, 0.035);
}

.admin-events__repeater-title,
.admin-events__actions,
.admin-events__form-actions,
.admin-events__modal-actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
}

.admin-events__form-actions {
    justify-content: flex-end;
}

/* =========================================================
   LIST
========================================================= */

.admin-events__list-header h3 {
    margin: 0 0 6px;
    color: #fff;
}

.admin-events__filters {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
}

.admin-events__filters input {
    min-width: 210px;
}

.admin-events__grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 18px;
}

.admin-events-card {
    overflow: hidden;
    border: 1px solid rgba(211, 139, 231, 0.22);
    border-radius: 20px;
    background: rgba(35, 19, 52, 0.85);
}

.admin-events-card__cover {
    height: 180px;
    background: linear-gradient(
        135deg,
        #432052,
        #1d183b
    );
}

.admin-events-card__cover img {
    width: 100%;
    height: 100%;
    object-fit: cover;
}

.admin-events-card__placeholder {
    display: grid;
    place-items: center;
    height: 100%;
    font-size: 3.5rem;
}

.admin-events-card__content {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 20px;
}

.admin-events-card__content h3 {
    margin: 0;
    color: #fff;
    font-size: 1.2rem;
}

.admin-events-card__badges {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
}

.admin-events-card__badges span {
    padding: 5px 10px;
    border: 1px solid rgba(211, 139, 231, 0.3);
    border-radius: 999px;
    background: rgba(137, 74, 166, 0.18);
    color: #e9c6f1;
    font-size: 0.75rem;
}

.admin-events-card__badges .is-published {
    border-color: rgba(98, 225, 173, 0.35);
    color: #9aefc7;
}

.admin-events-card__date,
.admin-events-card__status,
.admin-events-card__meta {
    margin: 0;
    color: #cdb8dc;
    font-size: 0.85rem;
}

.admin-events-card__description {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    margin: 0;
    color: #e0d2e8;
    line-height: 1.6;
}

.admin-events-card__actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    margin-top: 8px;
}

/* =========================================================
   EMPTY
========================================================= */

.admin-events__empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    padding: 50px 20px;
    border: 1px dashed rgba(211, 139, 231, 0.3);
    border-radius: 18px;
    color: #d9c6e5;
    text-align: center;
}

.admin-events__empty span {
    font-size: 3rem;
}

.admin-events__empty h3 {
    margin: 0;
    color: #fff;
}

/* =========================================================
   MODAL
========================================================= */

.admin-events__modal-overlay {
    position: fixed;
    inset: 0;
    z-index: 100000;
    display: grid;
    place-items: center;
    padding: 20px;
    background: rgba(7, 3, 15, 0.8);
    backdrop-filter: blur(8px);
}

.admin-events__modal {
    width: min(100%, 460px);
    padding: 28px;
    border: 1px solid rgba(222, 145, 235, 0.3);
    border-radius: 22px;
    background: #21122f;
    text-align: center;
    box-shadow: 0 20px 70px rgba(0, 0, 0, 0.4);
}

.admin-events__modal-icon {
    font-size: 2.5rem;
}

.admin-events__modal h3 {
    color: #fff;
}

.admin-events__modal p {
    color: #d9c6e5;
    line-height: 1.7;
}

.admin-events__modal-actions {
    justify-content: center;
    margin-top: 24px;
}

/* =========================================================
   RESPONSIVE
========================================================= */

@media (max-width: 1000px) {
    .admin-events__stats {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

@media (max-width: 760px) {
    .admin-events__header {
        align-items: stretch;
    }

    .admin-events__fields,
    .admin-events__grid {
        grid-template-columns: 1fr;
    }

    .admin-events__form {
        padding: 14px;
    }

    .admin-events__fieldset {
        padding: 14px;
    }

    .admin-events__filters,
    .admin-events__filters input,
    .admin-events__filters select {
        width: 100%;
    }
}

@media (max-width: 420px) {
    .admin-events__stats {
        grid-template-columns: 1fr;
    }
}
</style>
