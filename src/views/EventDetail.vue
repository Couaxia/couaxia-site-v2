
<script setup lang="ts">
import {
    computed,
    onMounted,
    onUnmounted,
    ref,
    watch
} from "vue";

import {
    useRoute,
    RouterLink
} from "vue-router";

import {
    getPublishedEventBySlug
} from "../services/events.service";

import type {
    CouaxiaEvent,
    EventCategory
} from "../services/events.service";

/* =========================================================
   ROUTER
========================================================= */

const route = useRoute();

/* =========================================================
   STATE
========================================================= */

const event = ref<CouaxiaEvent | null>(null);

const loading = ref(true);

const errorMessage = ref("");

const lightboxIndex = ref<number | null>(null);

/* =========================================================
   CURRENT SLUG
========================================================= */

const currentSlug = computed(() => {
    const slug = route.params.slug;

    return typeof slug === "string"
        ? slug
        : "";
});

/* =========================================================
   CATEGORY HELPERS
========================================================= */

const categoryConfig: Record<
    EventCategory,
    { label: string; icon: string }
> = {
    contest: {
        label: "Concours",
        icon: "🏆"
    },
    collaboration: {
        label: "Collaboration",
        icon: "🤝"
    },
    convention: {
        label: "Convention",
        icon: "🎪"
    },
    community: {
        label: "Communauté",
        icon: "🐙"
    },
    other: {
        label: "Autre événement",
        icon: "✨"
    }
};

const categoryLabel = computed(() => {
    if (!event.value) {
        return "Événement";
    }

    return categoryConfig[event.value.category]?.label
        ?? "Événement";
});

const categoryIcon = computed(() => {
    if (!event.value) {
        return "✨";
    }

    return categoryConfig[event.value.category]?.icon
        ?? "✨";
});

/* =========================================================
   DATE HELPERS
========================================================= */

function formatDate(value: string): string {
    if (!value) {
        return "Date à définir";
    }

    const date = new Date(`${value}T12:00:00`);

    if (Number.isNaN(date.getTime())) {
        return "Date à définir";
    }

    return new Intl.DateTimeFormat("fr-FR", {
        day: "numeric",
        month: "long",
        year: "numeric"
    }).format(date);
}

const formattedDate = computed(() => {
    if (!event.value) {
        return "";
    }

    const start = formatDate(event.value.start_date);

    if (
        !event.value.end_date ||
        event.value.end_date === event.value.start_date
    ) {
        return start;
    }

    return `${start} — ${formatDate(event.value.end_date)}`;
});

/* =========================================================
   EVENT STATUS
========================================================= */

type EventStatus = "upcoming" | "ongoing" | "finished";

const eventStatus = computed<EventStatus>(() => {
    if (!event.value) {
        return "finished";
    }

    const today = new Date();

    const todayString = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, "0"),
        String(today.getDate()).padStart(2, "0")
    ].join("-");

    const endDate =
        event.value.end_date || event.value.start_date;

    if (todayString < event.value.start_date) {
        return "upcoming";
    }

    if (todayString > endDate) {
        return "finished";
    }

    return "ongoing";
});

const statusLabel = computed(() => {
    switch (eventStatus.value) {
        case "upcoming":
            return "À venir";

        case "ongoing":
            return "En cours";

        default:
            return "Terminé";
    }
});

/* =========================================================
   SORTED RELATIONS
========================================================= */

const sortedLinks = computed(() => {
    return [...(event.value?.links ?? [])].sort(
        (a, b) => a.sort_order - b.sort_order
    );
});

const sortedImages = computed(() => {
    return [...(event.value?.images ?? [])].sort(
        (a, b) => a.sort_order - b.sort_order
    );
});

/* =========================================================
   SAFE EXTERNAL LINKS
========================================================= */

function safeExternalUrl(value: string): string | null {
    try {
        const url = new URL(value);

        if (
            url.protocol !== "https:" &&
            url.protocol !== "http:"
        ) {
            return null;
        }

        return url.href;
    } catch {
        return null;
    }
}

const validLinks = computed(() => {
    return sortedLinks.value
        .map(link => ({
            ...link,
            safeUrl: safeExternalUrl(link.url)
        }))
        .filter(
            (link): link is typeof link & { safeUrl: string } =>
                link.safeUrl !== null
        );
});

/* =========================================================
   LOAD EVENT
========================================================= */

let loadVersion = 0;

async function loadEvent() {
    const version = ++loadVersion;

    stopMascotHover();
    loading.value = true;
    errorMessage.value = "";
    event.value = null;
    lightboxIndex.value = null;

    try {
        const result = await getPublishedEventBySlug(
            currentSlug.value
        );

        if (version !== loadVersion) {
            return;
        }

        event.value = result;
    } catch (error) {
        if (version !== loadVersion) {
            return;
        }

        console.error(
            "Erreur chargement détail événement :",
            error
        );

        errorMessage.value =
            "Impossible de charger cet événement pour le moment.";
    } finally {
        if (version === loadVersion) {
            loading.value = false;
        }
    }
}

/* =========================================================
   LIGHTBOX
========================================================= */

const selectedImage = computed(() => {
    if (lightboxIndex.value === null) {
        return null;
    }

    return sortedImages.value[lightboxIndex.value] ?? null;
});

const lightboxCounter = computed(() => {
    if (lightboxIndex.value === null) {
        return "";
    }

    return `${lightboxIndex.value + 1} / ${sortedImages.value.length}`;
});

function openLightbox(index: number) {
    if (!sortedImages.value[index]) {
        return;
    }

    stopMascotHover();
    lightboxIndex.value = index;
}

function closeLightbox() {
    lightboxIndex.value = null;
}

function nextImage() {
    if (
        lightboxIndex.value === null ||
        sortedImages.value.length === 0
    ) {
        return;
    }

    lightboxIndex.value =
        (lightboxIndex.value + 1) % sortedImages.value.length;
}

function previousImage() {
    if (
        lightboxIndex.value === null ||
        sortedImages.value.length === 0
    ) {
        return;
    }

    lightboxIndex.value =
        (
            lightboxIndex.value - 1 +
            sortedImages.value.length
        ) % sortedImages.value.length;
}

function handleKeydown(keyboardEvent: KeyboardEvent) {
    if (lightboxIndex.value === null) {
        return;
    }

    if (keyboardEvent.key === "Escape") {
        closeLightbox();
    }

    if (keyboardEvent.key === "ArrowRight") {
        nextImage();
    }

    if (keyboardEvent.key === "ArrowLeft") {
        previousImage();
    }
}

/* =========================================================
   MASCOT - HOVER MESSAGES
   Même fonctionnement que la galerie du lore
========================================================= */

let mascotHoverTimer: number | null = null;
let lastMascotMessage = "";

function stopMascotHover() {
    if (mascotHoverTimer !== null) {
        window.clearTimeout(mascotHoverTimer);
        mascotHoverTimer = null;
    }
}

function getRandomMascotMessage(messages: string[]): string {
    const available = messages.filter(message => message !== lastMascotMessage);
    const choices = available.length ? available : messages;
    const message = choices[Math.floor(Math.random() * choices.length)] ?? "";
    lastMascotMessage = message;
    return message;
}

function sendMascotMessage(message: string) {
    if (!message.trim()) return;

    window.dispatchEvent(
        new CustomEvent("couaxia-mascot-message", {
            detail: { message, expression: "talking", duration: 6500 }
        })
    );
}

function startMascotHover(messages: string[]) {
    stopMascotHover();
    if (!messages.length) return;

    mascotHoverTimer = window.setTimeout(() => {
        sendMascotMessage(getRandomMascotMessage(messages));
        mascotHoverTimer = null;
    }, 350);
}

const heroMascotMessages = computed(() => {
    const title = event.value?.title ?? "cet événement";
    return [
        `Bienvenue dans les coulisses de ${title} ! 🐙💜`,
        `Tu veux en savoir plus sur ${title} ? Tu es au bon endroit !`,
        `Une aventure de plus à raconter aux POUP ! ✨`,
        `Regarde comme cette aventure est mémorable ! 👀`,
        `Chaque événement a sa petite histoire... et celui-ci aussi !`
    ];
});

const coverMascotMessages = computed(() => [
    `Voici l'affiche de ${event.value?.title ?? "l'événement"} ! 📸`,
    "Tu trouves cette affiche jolie ? Moi, oui ! 💜",
    "Une belle affiche pour une belle aventure ! ✨"
]);

const categoryMascotMessages = computed(() => [
    `${categoryIcon.value} Cet événement est dans la catégorie ${categoryLabel.value}.`,
    `Un peu de ${categoryLabel.value.toLowerCase()} dans mes aventures ! 🐙`,
    "Tu explores les différentes aventures de Couaxia ? 👀"
]);

const resultMascotMessages = computed(() => [
    `Les résultats de ${event.value?.title ?? "cet événement"} sont juste ici ! 🏆`,
    "Alors, qu'est-ce que tu penses de ce résultat ? 👀",
    "Chaque participation est déjà une aventure ! 💜"
]);

const linkMascotMessages = [
    "Tu veux retrouver les liens de cette aventure ? 🔗",
    "Attention, ces liens t'emmènent vers d'autres horizons ! 🚀",
    "Tout ce qu'il faut pour découvrir l'événement ! ✨"
];

const galleryMascotMessages = computed(() => [
    `Les souvenirs de ${event.value?.title ?? "cette aventure"} ! 📸`,
    "Des images qui valent mille tentacules ! 🐙",
    "Tu viens feuilleter notre album de souvenirs ? 💜",
    "Attention, nostalgie en approche ! ✨"
]);

function getImageMascotMessages(index: number): string[] {
    const image = sortedImages.value[index];
    return [
        image?.caption ? `Ce souvenir : ${image.caption} 📸` : `Souvenir numéro ${index + 1} ! 📸`,
        `Un petit instant immortalisé pendant ${event.value?.title ?? "notre aventure"} !`,
        "Tu veux voir cette image en grand ? Clique dessus ! 👀",
        "J'adore revoir nos souvenirs avec les POUP ! 💜"
    ];
}

const personalMascotMessages = computed(() => [
    "Oh, tu lis mon petit mot ? Ça me touche ! 💜",
    `Voici ce que je voulais partager à propos de ${event.value?.title ?? "cet événement"}.`,
    "Ce message vient tout droit de mes petits tentacules ! 🐙",
    "Merci de faire partie de cette aventure avec moi ! ✨"
]);

/* =========================================================
   LIFECYCLE
========================================================= */

onMounted(() => {
    window.addEventListener("keydown", handleKeydown);
});

onUnmounted(() => {
    loadVersion++;
    stopMascotHover();
    window.removeEventListener("keydown", handleKeydown);
    document.body.style.overflow = "";
});

watch(
    currentSlug,
    () => {
        loadEvent();
    },
    { immediate: true }
);

watch(
    lightboxIndex,
    isOpen => {
        document.body.style.overflow =
            isOpen === null ? "" : "hidden";
    }
);
</script>

<template>
    <main class="event-detail-page">

        <!-- =================================================
             LOADING
        ================================================== -->

        <section
            v-if="loading"
            class="detail-state"
            aria-live="polite"
        >
            <div class="detail-state__icon">🐙</div>

            <h1>Chargement de l'aventure...</h1>

            <p>Un petit instant, les souvenirs arrivent !</p>
        </section>

        <!-- =================================================
             ERROR
        ================================================== -->

        <section
            v-else-if="errorMessage"
            class="detail-state"
            role="alert"
        >
            <div class="detail-state__icon">🌊</div>

            <h1>Une petite vague est passée !</h1>

            <p>{{ errorMessage }}</p>

            <button
                type="button"
                class="detail-primary-button"
                @click="loadEvent"
            >
                Réessayer
            </button>

            <RouterLink
                to="/evenements"
                class="detail-back-link"
            >
                ← Retour aux événements
            </RouterLink>
        </section>

        <!-- =================================================
             NOT FOUND
        ================================================== -->

        <section
            v-else-if="!event"
            class="detail-state"
        >
            <div class="detail-state__icon">🔎</div>

            <h1>Événement introuvable</h1>

            <p>
                Cet événement n'existe pas ou n'est
                pas encore publié.
            </p>

            <RouterLink
                to="/evenements"
                class="detail-primary-button"
            >
                Voir les événements
            </RouterLink>
        </section>

        <!-- =================================================
             EVENT CONTENT
        ================================================== -->

        <template v-else>

            <!-- =============================================
                 HERO
            ============================================== -->

            <header class="detail-hero"
                @mouseenter="startMascotHover(heroMascotMessages)"
                @mouseleave="stopMascotHover"
            >

                <div class="detail-hero__inner">

                    <RouterLink
                        to="/evenements"
                        class="detail-back-link"
                    >
                        ← Tous les événements
                    </RouterLink>

                    <div class="detail-hero__layout">

                        <!-- COVER -->

                        <div class="detail-cover"
                                @mouseenter.stop="startMascotHover(coverMascotMessages)"
                                @mouseleave.stop="stopMascotHover"
                            >

                            <img
                                v-if="event.cover_image"
                                :src="event.cover_image"
                                :alt="`Affiche de ${event.title}`"
                                class="detail-cover__image"
                            >

                            <div
                                v-else
                                class="detail-cover__placeholder"
                            >
                                <span>{{ categoryIcon }}</span>
                            </div>

                        </div>

                        <!-- HEADER INFO -->

                        <div class="detail-hero__info">

                            <span class="detail-eyebrow">
                                ✦ UNE AVENTURE DE COUAXIA ✦
                            </span>

                            <div class="detail-badges">

                                <span class="detail-category"
                                    @mouseenter.stop="startMascotHover(categoryMascotMessages)"
                                    @mouseleave.stop="stopMascotHover"
                                >
                                    {{ categoryIcon }}
                                    {{ categoryLabel }}
                                </span>

                                <span
                                    class="detail-status"
                                    :class="`detail-status--${eventStatus}`"
                                >
                                    {{ statusLabel }}
                                </span>

                            </div>

                            <h1>{{ event.title }}</h1>

                            <p class="detail-date">
                                📅 {{ formattedDate }}
                            </p>

                            <p
                                v-if="event.description"
                                class="detail-hero__description"
                            >
                                {{ event.description }}
                            </p>

                            <div class="detail-hero__actions">

                                <a
                                    v-if="validLinks.length"
                                    :href="validLinks[0]?.safeUrl"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    class="detail-primary-button"
                                >
                                    🔗
                                    {{
                                        validLinks[0]?.label ||
                                        "Lien officiel"
                                    }}
                                </a>

                                <a
                                    v-if="sortedImages.length"
                                    href="#souvenirs"
                                    class="detail-secondary-button"
                                >
                                    📸 Voir les souvenirs
                                </a>

                            </div>

                        </div>

                    </div>

                </div>

            </header>

            <!-- =============================================
                 MAIN CONTENT
            ============================================== -->

            <div class="detail-container">

                <!-- =========================================
                     DESCRIPTION
                ========================================== -->

                <section
                    v-if="event.description"
                    class="detail-section"
                >
                    <div class="detail-section__heading">
                        <span>✨</span>
                        <h2>L'événement</h2>
                    </div>

                    <div class="detail-panel">
                        <p class="detail-long-text">
                            {{ event.description }}
                        </p>
                    </div>
                </section>

                <!-- =========================================
                     RESULTS
                ========================================== -->

                <section
                    v-if="event.result"
                    class="detail-section"
                >
                    <div class="detail-section__heading">
                        <span>🏆</span>
                        <h2>Les résultats</h2>
                    </div>

                    <div class="detail-panel detail-panel--result"
                        @mouseenter="startMascotHover(resultMascotMessages)"
                        @mouseleave="stopMascotHover"
                    >

                        <div class="detail-result-icon">
                            🏅
                        </div>

                        <p class="detail-long-text">
                            {{ event.result }}
                        </p>

                    </div>
                </section>

                <!-- =========================================
                     LINKS
                ========================================== -->

                <section
                    v-if="validLinks.length"
                    class="detail-section"
                >
                    <div class="detail-section__heading">
                        <span>🔗</span>
                        <h2>Liens de l'événement</h2>
                    </div>

                    <p class="detail-section__intro">
                        Retrouve tous les liens utiles
                        pour découvrir ou revivre cet événement.
                    </p>

                    <div class="detail-links-grid"
                        @mouseenter="startMascotHover(linkMascotMessages)"
                        @mouseleave="stopMascotHover"
                    >

                        <a
                            v-for="link in validLinks"
                            :key="link.id"
                            :href="link.safeUrl"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="detail-link-card"
                        >
                            <span class="detail-link-card__icon">
                                🔗
                            </span>

                            <span class="detail-link-card__label">
                                {{ link.label }}
                            </span>

                            <span class="detail-link-card__arrow">
                                ↗
                            </span>
                        </a>

                    </div>
                </section>

                <!-- =========================================
                     GALLERY
                ========================================== -->

                <section
                    v-if="sortedImages.length"
                    id="souvenirs"
                    class="detail-section"
                >
                    <div class="detail-section__heading">
                        <span>📸</span>
                        <h2>La galerie des souvenirs</h2>
                    </div>

                    <p class="detail-section__intro">
                        Des petits instants immortalisés
                        pendant cette aventure !
                    </p>

                    <div class="detail-gallery"
                        @mouseenter="startMascotHover(galleryMascotMessages)"
                        @mouseleave="stopMascotHover"
                    >

                        <button
                            v-for="(image, index) in sortedImages"
                            :key="image.id"
                            type="button"
                            class="detail-gallery__item"
                            :aria-label="
                                `Agrandir le souvenir ${index + 1}${
                                    image.caption
                                        ? ` : ${image.caption}`
                                        : ''
                                }`
                            "
                            @mouseenter.stop="startMascotHover(getImageMascotMessages(index))"
                            @mouseleave.stop="stopMascotHover"
                            @focus="startMascotHover(getImageMascotMessages(index))"
                            @blur="stopMascotHover"
                            @click="openLightbox(index)"
                        >
                            <img
                                :src="image.image_url"
                                :alt="
                                    image.caption ||
                                    `Souvenir ${index + 1} de ${event.title}`
                                "
                                loading="lazy"
                            >

                            <span
                                v-if="image.caption"
                                class="detail-gallery__caption"
                            >
                                {{ image.caption }}
                            </span>

                            <span
                                class="detail-gallery__zoom"
                                aria-hidden="true"
                            >
                                ⤢
                            </span>
                        </button>

                    </div>
                </section>

                <!-- =========================================
                     PERSONAL MESSAGE
                ========================================== -->

                <section
                    v-if="event.personal_message"
                    class="detail-section"
                >
                    <div class="detail-section__heading">
                        <span>💜</span>
                        <h2>Le mot de Couaxia</h2>
                    </div>

                    <div class="detail-personal-message"
                        @mouseenter="startMascotHover(personalMascotMessages)"
                        @mouseleave="stopMascotHover"
                    >

                        <span class="detail-quote-icon">
                            ❝
                        </span>

                        <p class="detail-long-text">
                            {{ event.personal_message }}
                        </p>

                        <div class="detail-signature">
                            🐙 Couaxia
                        </div>

                    </div>
                </section>

                <!-- =========================================
                     FOOTER
                ========================================== -->

                <div class="detail-footer">

                    <RouterLink
                        to="/evenements"
                        class="detail-secondary-button"
                    >
                        ← Retour à tous les événements
                    </RouterLink>

                </div>

            </div>

        </template>

        <!-- =================================================
             LIGHTBOX
        ================================================== -->

        <Teleport to="body">

            <div
                v-if="selectedImage"
                class="detail-lightbox"
                role="dialog"
                aria-modal="true"
                :aria-label="
                    `Souvenir ${lightboxCounter}`
                "
                @click.self="closeLightbox"
            >

                <button
                    type="button"
                    class="detail-lightbox__close"
                    aria-label="Fermer la galerie"
                    @click="closeLightbox"
                >
                    ✕
                </button>

                <button
                    v-if="sortedImages.length > 1"
                    type="button"
                    class="detail-lightbox__nav detail-lightbox__nav--prev"
                    aria-label="Image précédente"
                    @click="previousImage"
                >
                    ‹
                </button>

                <div class="detail-lightbox__content">

                    <img
                        :src="selectedImage.image_url"
                        :alt="
                            selectedImage.caption ||
                            `Souvenir de ${event?.title || 'Couaxia'}`
                        "
                    >

                    <p v-if="selectedImage.caption">
                        {{ selectedImage.caption }}
                    </p>

                    <span class="detail-lightbox__counter">
                        {{ lightboxCounter }}
                    </span>

                </div>

                <button
                    v-if="sortedImages.length > 1"
                    type="button"
                    class="detail-lightbox__nav detail-lightbox__nav--next"
                    aria-label="Image suivante"
                    @click="nextImage"
                >
                    ›
                </button>

            </div>

        </Teleport>

    </main>
</template>

<style scoped>
/* =========================================================
   PAGE
========================================================= */

.event-detail-page {
    min-height: 100vh;
    padding-bottom: 80px;
    color: #f8ecff;
    background:
        radial-gradient(
            ellipse at 10% 30%,
            rgba(132, 48, 171, 0.12),
            transparent 38%
        ),
        radial-gradient(
            ellipse at 90% 75%,
            rgba(231, 52, 154, 0.08),
            transparent 35%
        ),
        #10091b;
}

/* =========================================================
   LOADING / ERROR / NOT FOUND
========================================================= */

.detail-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 18px;
    min-height: 65vh;
    padding: 60px 24px;
    text-align: center;
}

.detail-state__icon {
    font-size: 3.5rem;
}

.detail-state h1 {
    margin: 0;
    color: #fff;
    font-size: clamp(1.8rem, 4vw, 2.7rem);
}

.detail-state p {
    max-width: 500px;
    color: #cdb9da;
    line-height: 1.8;
}

/* =========================================================
   HERO
========================================================= */

.detail-hero {
    padding: 65px 24px 75px;
    border-bottom: 1px solid rgba(229, 143, 234, 0.15);
    background:
        radial-gradient(
            ellipse at 70% 35%,
            rgba(173, 54, 163, 0.16),
            transparent 50%
        ),
        linear-gradient(
            135deg,
            #241033,
            #110a20 70%,
            #1c0b2d
        );
}

.detail-hero__inner {
    max-width: 1200px;
    margin: 0 auto;
}

.detail-back-link {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 35px;
    color: #e8a0dc;
    font-size: 0.9rem;
    text-decoration: none;
    transition: color 0.2s ease;
}

.detail-back-link:hover {
    color: #fff;
}

.detail-hero__layout {
    display: grid;
    grid-template-columns: minmax(250px, 400px) minmax(0, 1fr);
    align-items: center;
    gap: 55px;
}

/* =========================================================
   COVER
========================================================= */

.detail-cover {
    overflow: hidden;
    width: 100%;
    aspect-ratio: 4 / 5;
    border: 1px solid rgba(235, 150, 225, 0.3);
    border-radius: 24px;
    background: #2d163d;
    box-shadow: 0 20px 55px rgba(0, 0, 0, 0.3);
}

.detail-cover__image {
    width: 100%;
    height: 100%;
    object-fit: cover;
}

.detail-cover__placeholder {
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
    background: linear-gradient(
        135deg,
        #6d2d7c,
        #25153c
    );
}

.detail-cover__placeholder span {
    font-size: 6rem;
}

/* =========================================================
   HERO INFO
========================================================= */

.detail-eyebrow {
    color: #f3a2e4;
    font-size: 0.75rem;
    font-weight: 800;
    letter-spacing: 0.16em;
}

.detail-badges {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin: 20px 0;
}

.detail-category,
.detail-status {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 8px 13px;
    border: 1px solid rgba(236, 159, 230, 0.3);
    border-radius: 999px;
    background: rgba(70, 32, 85, 0.6);
    color: #f0d4f3;
    font-size: 0.8rem;
    font-weight: 700;
}

.detail-status--upcoming {
    color: #8ff0d8;
}

.detail-status--ongoing {
    color: #ffd18a;
}

.detail-status--finished {
    color: #e9b5f0;
}

.detail-hero__info h1 {
    margin: 0 0 20px;
    color: #fff;
    font-size: clamp(2rem, 4.5vw, 3.7rem);
    line-height: 1.15;
    overflow-wrap: anywhere;
}

.detail-date {
    margin: 0 0 25px;
    color: #f0b5e8;
    font-weight: 700;
}

.detail-hero__description {
    max-width: 650px;
    margin: 0;
    color: #d9c7e2;
    font-size: 1rem;
    line-height: 1.9;
    white-space: pre-line;
}

.detail-hero__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 13px;
    margin-top: 30px;
}

/* =========================================================
   BUTTONS
========================================================= */

.detail-primary-button,
.detail-secondary-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    padding: 13px 20px;
    border-radius: 12px;
    font: inherit;
    font-size: 0.9rem;
    font-weight: 800;
    text-align: center;
    text-decoration: none;
    cursor: pointer;
    transition: 0.2s ease;
}

.detail-primary-button {
    border: 1px solid #db73cf;
    background: linear-gradient(
        135deg,
        #a53d9b,
        #7138a0
    );
    color: #fff;
}

.detail-primary-button:hover {
    filter: brightness(1.15);
    transform: translateY(-2px);
}

.detail-secondary-button {
    border: 1px solid rgba(229, 149, 230, 0.4);
    background: rgba(76, 36, 90, 0.35);
    color: #f5d7f2;
}

.detail-secondary-button:hover {
    border-color: #f2a4e7;
    background: rgba(136, 51, 143, 0.4);
}

/* =========================================================
   CONTENT
========================================================= */

.detail-container {
    width: min(1100px, calc(100% - 40px));
    margin: 0 auto;
}

.detail-section {
    margin-top: 65px;
    scroll-margin-top: 110px;
}

.detail-section__heading {
    display: flex;
    align-items: center;
    gap: 14px;
    margin-bottom: 22px;
}

.detail-section__heading > span {
    font-size: 1.6rem;
}

.detail-section__heading h2 {
    margin: 0;
    color: #fff;
    font-size: clamp(1.5rem, 3vw, 2rem);
}

.detail-section__intro {
    margin: -8px 0 25px;
    color: #cdb9da;
    line-height: 1.7;
}

.detail-panel {
    padding: 30px;
    border: 1px solid rgba(222, 143, 234, 0.2);
    border-radius: 20px;
    background: rgba(42, 21, 60, 0.7);
}

.detail-long-text {
    margin: 0;
    color: #e4d3ea;
    font-size: 1rem;
    line-height: 1.9;
    white-space: pre-line;
    overflow-wrap: anywhere;
}

/* =========================================================
   RESULTS
========================================================= */

.detail-panel--result {
    display: flex;
    align-items: flex-start;
    gap: 22px;
    background:
        linear-gradient(
            135deg,
            rgba(112, 61, 128, 0.35),
            rgba(47, 25, 66, 0.85)
        );
}

.detail-result-icon {
    font-size: 2.2rem;
}

/* =========================================================
   LINKS
========================================================= */

.detail-links-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
}

.detail-link-card {
    display: flex;
    align-items: center;
    gap: 14px;
    min-width: 0;
    padding: 20px;
    border: 1px solid rgba(222, 143, 234, 0.25);
    border-radius: 16px;
    background: #281534;
    color: #fff;
    text-decoration: none;
    transition: 0.2s ease;
}

.detail-link-card:hover {
    transform: translateY(-3px);
    border-color: #e98bdc;
    background: #382044;
}

.detail-link-card__icon {
    display: grid;
    flex: 0 0 42px;
    place-items: center;
    width: 42px;
    height: 42px;
    border-radius: 12px;
    background: rgba(203, 83, 183, 0.2);
    font-size: 1.2rem;
}

.detail-link-card__label {
    flex: 1;
    min-width: 0;
    font-weight: 700;
    overflow-wrap: anywhere;
}

.detail-link-card__arrow {
    color: #e7a4e0;
    font-size: 1.3rem;
}

/* =========================================================
   GALLERY
========================================================= */

.detail-gallery {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 18px;
}

.detail-gallery__item {
    position: relative;
    display: block;
    overflow: hidden;
    width: 100%;
    padding: 0;
    aspect-ratio: 4 / 3;
    border: 1px solid rgba(225, 149, 229, 0.25);
    border-radius: 16px;
    background: #261633;
    cursor: zoom-in;
}

.detail-gallery__item img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 0.3s ease;
}

.detail-gallery__item:hover img {
    transform: scale(1.07);
}

.detail-gallery__caption {
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    padding: 28px 12px 12px;
    background: linear-gradient(
        transparent,
        rgba(10, 5, 19, 0.92)
    );
    color: #fff;
    font-size: 0.85rem;
    text-align: left;
    overflow-wrap: anywhere;
}

.detail-gallery__zoom {
    position: absolute;
    top: 12px;
    right: 12px;
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    border-radius: 9px;
    background: rgba(15, 8, 25, 0.7);
    color: #fff;
    font-size: 1.2rem;
}

/* =========================================================
   PERSONAL MESSAGE
========================================================= */

.detail-personal-message {
    position: relative;
    overflow: hidden;
    padding: 45px;
    border: 1px solid rgba(240, 149, 223, 0.35);
    border-radius: 24px;
    background:
        radial-gradient(
            circle at 100% 0%,
            rgba(221, 81, 173, 0.17),
            transparent 45%
        ),
        linear-gradient(
            135deg,
            #3b1a4a,
            #21132f
        );
}

.detail-quote-icon {
    display: block;
    margin-bottom: 10px;
    color: #f3a1e0;
    font-size: 3rem;
    line-height: 1;
}

.detail-signature {
    margin-top: 25px;
    color: #f4a5e4;
    font-size: 1.2rem;
    font-weight: 800;
    text-align: right;
}

/* =========================================================
   FOOTER
========================================================= */

.detail-footer {
    display: flex;
    justify-content: center;
    margin-top: 75px;
}

/* =========================================================
   LIGHTBOX
========================================================= */

.detail-lightbox {
    position: fixed;
    z-index: 99999;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 65px 80px;
    background: rgba(7, 4, 15, 0.96);
    backdrop-filter: blur(12px);
}

.detail-lightbox__content {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 15px;
    max-width: 100%;
    max-height: 100%;
}

.detail-lightbox__content img {
    display: block;
    max-width: 100%;
    max-height: 70vh;
    border-radius: 12px;
    object-fit: contain;
}

.detail-lightbox__content p {
    max-width: 700px;
    margin: 0;
    color: #f3e1f6;
    text-align: center;
    line-height: 1.6;
}

.detail-lightbox__counter {
    color: #c9aed7;
    font-size: 0.85rem;
}

.detail-lightbox__close,
.detail-lightbox__nav {
    position: absolute;
    display: grid;
    place-items: center;
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 50%;
    background: rgba(58, 34, 76, 0.85);
    color: #fff;
    cursor: pointer;
}

.detail-lightbox__close {
    top: 20px;
    right: 25px;
    width: 44px;
    height: 44px;
    font-size: 1.3rem;
}

.detail-lightbox__nav {
    top: 50%;
    width: 48px;
    height: 48px;
    transform: translateY(-50%);
    font-size: 2.2rem;
}

.detail-lightbox__nav--prev {
    left: 20px;
}

.detail-lightbox__nav--next {
    right: 20px;
}

.detail-lightbox__close:hover,
.detail-lightbox__nav:hover {
    background: #a53d9b;
}

/* =========================================================
   RESPONSIVE
========================================================= */

@media (max-width: 900px) {
    .detail-hero__layout {
        grid-template-columns: 1fr;
        gap: 35px;
    }

    .detail-cover {
        max-width: 380px;
        margin: 0 auto;
    }

    .detail-hero__info {
        text-align: center;
    }

    .detail-badges,
    .detail-hero__actions {
        justify-content: center;
    }

    .detail-hero__description {
        margin: 0 auto;
    }

    .detail-gallery {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

@media (max-width: 650px) {
    .detail-hero {
        padding: 35px 18px 55px;
    }

    .detail-container {
        width: min(100% - 28px, 1100px);
    }

    .detail-section {
        margin-top: 45px;
    }

    .detail-panel {
        padding: 22px;
    }

    .detail-panel--result {
        flex-direction: column;
    }

    .detail-links-grid {
        grid-template-columns: 1fr;
    }

    .detail-gallery {
        gap: 10px;
    }

    .detail-gallery__caption {
        font-size: 0.75rem;
    }

    .detail-personal-message {
        padding: 27px 22px;
    }

    .detail-lightbox {
        padding: 70px 15px;
    }

    .detail-lightbox__nav {
        top: auto;
        bottom: 20px;
        transform: none;
        width: 42px;
        height: 42px;
    }

    .detail-lightbox__nav--prev {
        left: 20px;
    }

    .detail-lightbox__nav--next {
        right: 20px;
    }
}

@media (prefers-reduced-motion: reduce) {
    .detail-primary-button,
    .detail-secondary-button,
    .detail-link-card,
    .detail-gallery__item img {
        transition: none;
    }
}
</style>
