
<script setup lang="ts">
import {
    computed,
    onMounted,
    onBeforeUnmount,
    ref
} from "vue";

import { useRouter } from "vue-router";

import {
    getPublishedEvents
} from "../services/events.service";

import type {
    CouaxiaEvent,
    EventCategory
} from "../services/events.service";

/* =========================================================
   ROUTER
========================================================= */

const router = useRouter();

/* =========================================================
   STATE
========================================================= */

const events = ref<CouaxiaEvent[]>([]);

const loading = ref(true);

const errorMessage = ref("");

const selectedYear = ref("all");

const selectedCategory = ref("all");

/* =========================================================
   CATEGORIES
========================================================= */

const categories: {
    value: EventCategory | "all";
    label: string;
    icon: string;
}[] = [
    {
        value: "all",
        label: "Tous",
        icon: "✨"
    },
    {
        value: "contest",
        label: "Concours",
        icon: "🏆"
    },
    {
        value: "collaboration",
        label: "Collaborations",
        icon: "🤝"
    },
    {
        value: "convention",
        label: "Conventions",
        icon: "🎪"
    },
    {
        value: "community",
        label: "Communauté",
        icon: "🐙"
    },
    {
        value: "other",
        label: "Autres",
        icon: "💜"
    }
];

/* =========================================================
   DATE HELPERS
========================================================= */

function parseDate(value: string): Date {
    return new Date(`${value}T12:00:00`);
}

function formatDate(value: string): string {
    if (!value) {
        return "Date à définir";
    }

    const date = parseDate(value);

    if (Number.isNaN(date.getTime())) {
        return "Date à définir";
    }

    return new Intl.DateTimeFormat("fr-FR", {
        day: "numeric",
        month: "long",
        year: "numeric"
    }).format(date);
}

function formatDateRange(
    event: CouaxiaEvent
): string {
    if (
        !event.end_date ||
        event.end_date === event.start_date
    ) {
        return formatDate(event.start_date);
    }

    return `${formatDate(event.start_date)} — ${formatDate(event.end_date)}`;
}

/* =========================================================
   EVENT STATUS
========================================================= */

type EventStatus =
    | "upcoming"
    | "ongoing"
    | "finished";

function getEventStatus(
    event: CouaxiaEvent
): EventStatus {
    const today = new Date();

    const todayString = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, "0"),
        String(today.getDate()).padStart(2, "0")
    ].join("-");

    const endDate =
        event.end_date || event.start_date;

    if (todayString < event.start_date) {
        return "upcoming";
    }

    if (todayString > endDate) {
        return "finished";
    }

    return "ongoing";
}

function getStatusLabel(
    event: CouaxiaEvent
): string {
    const status = getEventStatus(event);

    if (status === "upcoming") {
        return "À venir";
    }

    if (status === "ongoing") {
        return "En cours";
    }

    return "Terminé";
}

/* =========================================================
   CATEGORY HELPERS
========================================================= */

function getCategoryLabel(
    category: EventCategory
): string {
    const found = categories.find(
        item => item.value === category
    );

    return found?.label || "Événement";
}

function getCategoryIcon(
    category: EventCategory
): string {
    const found = categories.find(
        item => item.value === category
    );

    return found?.icon || "✨";
}

/* =========================================================
   COMPUTED - YEARS
========================================================= */

const availableYears = computed(() => {
    const years = events.value.map(
        event => event.start_date.slice(0, 4)
    );

    return [
        ...new Set(years)
    ].sort((a, b) => Number(b) - Number(a));
});

/* =========================================================
   COMPUTED - FILTERED EVENTS
========================================================= */

const filteredEvents = computed(() => {
    return events.value.filter(event => {
        const matchesYear =
            selectedYear.value === "all" ||
            event.start_date.startsWith(
                selectedYear.value
            );

        const matchesCategory =
            selectedCategory.value === "all" ||
            event.category === selectedCategory.value;

        return matchesYear && matchesCategory;
    });
});

/* =========================================================
   COMPUTED - GROUP BY YEAR
========================================================= */

const groupedEvents = computed(() => {
    const groups: Record<string, CouaxiaEvent[]> = {};

    for (const event of filteredEvents.value) {
        const year = event.start_date.slice(0, 4);

        if (!groups[year]) {
            groups[year] = [];
        }

        groups[year]!.push(event);
    }

    return Object.entries(groups)
        .sort(([yearA], [yearB]) => {
            return Number(yearB) - Number(yearA);
        })
        .map(([year, items]) => ({
            year,
            events: items.sort((a, b) =>
                b.start_date.localeCompare(a.start_date)
            )
        }));
});

/* =========================================================
   COMPUTED - STATS
========================================================= */

const totalEvents = computed(
    () => events.value.length
);

const totalYears = computed(
    () => availableYears.value.length
);

const totalMemories = computed(() => {
    return events.value.reduce(
        (total, event) =>
            total + event.images.length,
        0
    );
});

/* =========================================================
   LOAD EVENTS
========================================================= */

async function loadEvents() {
    loading.value = true;
    errorMessage.value = "";

    try {
        events.value = await getPublishedEvents();
    } catch (error) {
        console.error(
            "Erreur chargement événements publics :",
            error
        );

        errorMessage.value =
            error instanceof Error
                ? error.message
                : "Impossible de charger les événements.";

        events.value = [];
    } finally {
        loading.value = false;
    }
}

/* =========================================================
   NAVIGATION
========================================================= */

function openEvent(event: CouaxiaEvent) {
    router.push({
        name: "event-detail",
        params: {
            slug: event.slug
        }
    });
}

/* =========================================================
   MASCOT - EVENTS MESSAGES
========================================================= */

const eventsMascotMessages = [
    "Bienvenue dans les aventures de Couaxia ! 🐙💜",
    "Pssst ! Viens découvrir tous nos souvenirs ! 📸",
    "Un événement approche ? Prépare tes tentacules ! 🎉",
    "Chaque aventure mérite un souvenir... même les plus chaotiques !",
    "Les POUP font partie de chaque aventure ! Oui, toi aussi ! 💜",
    "J'ai rangé tous les souvenirs ici ! Enfin... presque tous. 👀",
    "Des concours, des collaborations et plein de surprises ! ✨",
    "Tu viens fouiller dans mes souvenirs ? Je te surveille ! 👀",
    "Attention ! Certains souvenirs peuvent provoquer une crise de nostalgie !",
    "Regarde tout ce qu'on a vécu ensemble ! Ça mérite bien un câlin de kraken ! 🐙"
];

let lastMascotMessage = "";

/* =========================================================
   MASCOT HOVER - SAME SYSTEM AS HISTORY GALLERY
========================================================= */

let mascotHoverTimer: number | null = null;

function stopMascotHover() {
    if (mascotHoverTimer !== null) {
        window.clearTimeout(mascotHoverTimer);
        mascotHoverTimer = null;
    }
}

function startMascotHover(messages: string[]) {
    stopMascotHover();

    mascotHoverTimer = window.setTimeout(() => {
        const available = messages.filter(
            message => message !== lastMascotMessage
        );
        const choices = available.length ? available : messages;
        const message = choices[Math.floor(Math.random() * choices.length)] ?? "";

        if (message) {
            lastMascotMessage = message;
            window.dispatchEvent(
                new CustomEvent("couaxia-mascot-message", {
                    detail: { message }
                })
            );
        }

        mascotHoverTimer = null;
    }, 350);
}

function speakAboutEvent(event: CouaxiaEvent) {
    startMascotHover([
        `Oh, ${event.title} ! Ça me rappelle de bons souvenirs ! 🐙`,
        `Tu veux en savoir plus sur ${event.title} ? 👀`,
        `Cet événement mérite bien un petit coup d'œil ! 💜`,
        `Une aventure de plus à partager avec les POUP ! ✨`,
        `Clique sur Découvrir l'événement pour voir la suite ! 📸`
    ]);
}

function speakAboutCategory(label: string) {
    startMascotHover([
        `Tu explores la catégorie ${label} ? 👀`,
        `Voyons ce qu'on trouve dans ${label} ! 🐙`,
        `J'espère que tu vas trouver de jolis souvenirs ! 💜`
    ]);
}

/* =========================================================
   MOUNT / UNMOUNT
========================================================= */

onMounted(() => {
    void loadEvents();
});

onBeforeUnmount(() => {
    stopMascotHover();
});
</script>

<template>
    <main class="events-page">

        <!-- =================================================
             HERO
        ================================================== -->

        <header
            class="events-hero"
            tabindex="0"
            @mouseenter="startMascotHover(eventsMascotMessages)"
            @mouseleave="stopMascotHover"
            @focus="startMascotHover(eventsMascotMessages)"
            @blur="stopMascotHover"
        >

            <div class="events-hero__glow"></div>

            <div class="events-hero__content">

                <span class="events-hero__eyebrow">
                    ✦ LES AVENTURES DE COUAXIA ✦
                </span>

                <h1>
                    Événements
                    <span>& Souvenirs</span>
                </h1>

                <p>
                    Concours, collaborations, conventions
                    et moments inoubliables...
                    Retrouve ici toutes mes aventures VTuber
                    et les souvenirs partagés avec les POUP !
                </p>

                <div class="events-hero__decor">
                    <span>🐙</span>
                    <span>✦</span>
                    <span>💜</span>
                    <span>✦</span>
                    <span>✨</span>
                </div>



            </div>

        </header>

        <!-- =================================================
             CONTENT
        ================================================== -->

        <div class="events-container">

            <!-- =============================================
                 LOADING
            ============================================== -->

            <section
                v-if="loading"
                class="events-state"
                aria-live="polite"
            >
                <span class="events-state__icon">
                    🐙
                </span>

                <h2>Chargement des aventures...</h2>

                <p>
                    Les souvenirs arrivent !
                </p>
            </section>

            <!-- =============================================
                 ERROR
            ============================================== -->

            <section
                v-else-if="errorMessage"
                class="events-state events-state--error"
                role="alert"
            >
                <span class="events-state__icon">
                    ⚠️
                </span>

                <h2>Oups, une petite vague !</h2>

                <p>
                    {{ errorMessage }}
                </p>

                <button
                    type="button"
                    class="events-button"
                    @click="loadEvents"
                >
                    ↻ Réessayer
                </button>
            </section>

            <!-- =============================================
                 EMPTY
            ============================================== -->

            <section
                v-else-if="events.length === 0"
                class="events-state"
            >
                <span class="events-state__icon">
                    🐙
                </span>

                <h2>Les aventures arrivent bientôt !</h2>

                <p>
                    Aucun événement n'est encore publié.
                    Reviens bientôt découvrir
                    les prochaines aventures de Couaxia !
                </p>
            </section>

            <!-- =============================================
                 EVENTS
            ============================================== -->

            <template v-else>

                <!-- =========================================
                     STATS
                ========================================== -->

                <section class="events-stats">

                    <div class="events-stat">
                        <strong>{{ totalEvents }}</strong>
                        <span>Événements</span>
                    </div>

                    <div class="events-stat">
                        <strong>{{ totalYears }}</strong>
                        <span>Années d'aventures</span>
                    </div>

                    <div class="events-stat">
                        <strong>{{ totalMemories }}</strong>
                        <span>Souvenirs</span>
                    </div>

                </section>

                <!-- =========================================
                     FILTERS
                ========================================== -->

                <section class="events-filters">

                    <div class="events-filters__heading">

                        <div>
                            <span class="events-section-eyebrow">
                                ✨ EXPLORER
                            </span>

                            <h2>
                                Mes participations
                            </h2>
                        </div>

                        <span class="events-filters__count">
                            {{ filteredEvents.length }}
                            événement(s)
                        </span>

                    </div>

                    <!-- YEARS -->

                    <div class="events-filters__years">

                        <button
                            type="button"
                            :class="{
                                'is-active':
                                    selectedYear === 'all'
                            }"
                            @click="selectedYear = 'all'"
                        >
                            Toutes les années
                        </button>

                        <button
                            v-for="year in availableYears"
                            :key="year"
                            type="button"
                            :class="{
                                'is-active':
                                    selectedYear === year
                            }"
                            @click="selectedYear = year"
                        >
                            {{ year }}
                        </button>

                    </div>

                    <!-- CATEGORIES -->

                    <div class="events-filters__categories">

                        <button
                            v-for="category in categories"
                            :key="category.value"
                            @mouseenter="speakAboutCategory(category.label)"
                            @mouseleave="stopMascotHover"
                            @focus="speakAboutCategory(category.label)"
                            @blur="stopMascotHover"
                            type="button"
                            :class="{
                                'is-active':
                                    selectedCategory === category.value
                            }"
                            @click="
                                selectedCategory = category.value
                            "
                        >
                            <span aria-hidden="true">
                                {{ category.icon }}
                            </span>

                            {{ category.label }}
                        </button>

                    </div>

                </section>

                <!-- =========================================
                     NO FILTER RESULT
                ========================================== -->

                <section
                    v-if="filteredEvents.length === 0"
                    class="events-state"
                >
                    <span class="events-state__icon">
                        🔎
                    </span>

                    <h2>Aucun événement trouvé</h2>

                    <p>
                        Aucun événement ne correspond
                        aux filtres sélectionnés.
                    </p>

                    <button
                        type="button"
                        class="events-button"
                        @click="
                            selectedYear = 'all';
                            selectedCategory = 'all'
                        "
                    >
                        Réinitialiser les filtres
                    </button>
                </section>

                <!-- =========================================
                     GROUPS
                ========================================== -->

                <section
                    v-for="group in groupedEvents"
                    :key="group.year"
                    class="events-year"
                >

                    <div class="events-year__header">

                        <div class="events-year__title">

                            <span class="events-year__sparkle">
                                ✦
                            </span>

                            <h2>{{ group.year }}</h2>

                            <span class="events-year__line"></span>

                        </div>

                        <span class="events-year__count">
                            {{ group.events.length }}
                            événement(s)
                        </span>

                    </div>

                    <!-- =====================================
                         EVENT CARDS
                    ====================================== -->

                    <div class="events-grid">

                        <article
                            v-for="event in group.events"
                            :key="event.id"
                            class="event-card"
                            tabindex="0"
                            @mouseenter="speakAboutEvent(event)"
                            @mouseleave="stopMascotHover"
                            @focus="speakAboutEvent(event)"
                            @blur="stopMascotHover"
                        >

                            <!-- COVER -->

                            <div class="event-card__cover">

                                <img
                                    v-if="event.cover_image"
                                    :src="event.cover_image"
                                    :alt="`Affiche de ${event.title}`"
                                    loading="lazy"
                                >

                                <div
                                    v-else
                                    class="event-card__placeholder"
                                >
                                    {{
                                        getCategoryIcon(
                                            event.category
                                        )
                                    }}
                                </div>

                                <span
                                    class="event-card__status"
                                    :class="
                                        `event-card__status--${getEventStatus(event)}`
                                    "
                                >
                                    {{ getStatusLabel(event) }}
                                </span>

                            </div>

                            <!-- CONTENT -->

                            <div class="event-card__content">

                                <span class="event-card__category">
                                    {{
                                        getCategoryIcon(
                                            event.category
                                        )
                                    }}

                                    {{
                                        getCategoryLabel(
                                            event.category
                                        )
                                    }}
                                </span>

                                <h3>
                                    {{ event.title }}
                                </h3>

                                <p class="event-card__date">
                                    📅 {{ formatDateRange(event) }}
                                </p>

                                <p
                                    v-if="event.description"
                                    class="event-card__description"
                                >
                                    {{ event.description }}
                                </p>

                                <div class="event-card__meta">

                                    <span v-if="event.links.length">
                                        🔗 {{ event.links.length }}
                                        lien(s)
                                    </span>

                                    <span v-if="event.images.length">
                                        📸 {{ event.images.length }}
                                        souvenir(s)
                                    </span>

                                </div>

                                <button
                                    type="button"
                                    class="event-card__button"
                                    @click="openEvent(event)"
                                >
                                    Découvrir l'événement
                                    <span aria-hidden="true">
                                        →
                                    </span>
                                </button>

                            </div>

                        </article>

                    </div>

                </section>

            </template>

        </div>

    </main>
</template>

<style scoped>
/* =========================================================
   PAGE
========================================================= */

.events-page {
    min-height: 100vh;
    padding-bottom: 100px;
    color: #f8ecff;
    background:
        radial-gradient(
            ellipse at 15% 12%,
            rgba(132, 48, 171, 0.16),
            transparent 38%
        ),
        radial-gradient(
            ellipse at 90% 45%,
            rgba(231, 52, 154, 0.09),
            transparent 35%
        ),
        #10091b;
}

/* =========================================================
   HERO
========================================================= */

.events-hero {
    position: relative;
    overflow: hidden;
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 360px;
    padding: 85px 24px 70px;
    border-bottom: none;
    /* Bannière personnelle derrière le titre et la description. */
    background-image:
        linear-gradient(90deg, rgba(17, 7, 32, 0.78), rgba(26, 8, 41, 0.46), rgba(17, 7, 32, 0.78)),
        url("https://ik.imagekit.io/couaxia/artworks/forme-3/0.webp?updatedAt=1795217166583");
    background-position: center 20%;
    background-size: cover;
    background-repeat: no-repeat;
    background-color: #170c29;
}

.events-hero__glow {
    position: absolute;
    width: 550px;
    height: 550px;
    border-radius: 50%;
    background: rgba(224, 69, 187, 0.08);
    filter: blur(85px);
    pointer-events: none;
}

.events-hero__content {
    position: relative;
    z-index: 1;
    max-width: 800px;
    text-align: center;
}

.events-hero__eyebrow,
.events-section-eyebrow {
    color: #f3a2e4;
    font-size: 0.75rem;
    font-weight: 800;
    letter-spacing: 0.18em;
}

.events-hero h1 {
    margin: 18px 0 22px;
    color: #fff;
    font-size: clamp(2.7rem, 6vw, 5rem);
    line-height: 1.1;
}

.events-hero h1 span {
    display: block;
    background: linear-gradient(
        90deg,
        #ff8fdb,
        #c48aff,
        #76e9e9
    );
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
}

.events-hero p {
    max-width: 670px;
    margin: 0 auto;
    color: #d7bfdc;
    font-size: 1.05rem;
    line-height: 1.85;
}

.events-hero__decor {
    display: flex;
    justify-content: center;
    gap: 24px;
    margin-top: 30px;
    font-size: 1.3rem;
}

/* =========================================================
   CONTAINER
========================================================= */

.events-container {
    width: min(1200px, calc(100% - 40px));
    margin: 0 auto;
}

/* =========================================================
   STATES
========================================================= */

.events-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 15px;
    min-height: 320px;
    padding: 50px 24px;
    text-align: center;
}

.events-state__icon {
    font-size: 3rem;
}

.events-state h2 {
    margin: 0;
    color: #fff;
    font-size: 1.6rem;
}

.events-state p {
    max-width: 520px;
    color: #cbb8d5;
    line-height: 1.8;
}

.events-button {
    padding: 12px 22px;
    border: 1px solid #d66bc8;
    border-radius: 12px;
    background: #442052;
    color: #fff;
    font: inherit;
    font-weight: 700;
    cursor: pointer;
}

/* =========================================================
   STATS
========================================================= */

.events-stats {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 18px;
    margin: 45px 0 55px;
}

.events-stat {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: 25px;
    border: 1px solid rgba(221, 147, 237, 0.2);
    border-radius: 20px;
    background: rgba(42, 21, 60, 0.65);
}

.events-stat strong {
    color: #f5a2e4;
    font-size: 2.2rem;
}

.events-stat span {
    color: #d3bddf;
    font-size: 0.85rem;
}

/* =========================================================
   FILTERS
========================================================= */

.events-filters {
    display: flex;
    flex-direction: column;
    gap: 22px;
    margin-bottom: 55px;
}

.events-filters__heading {
    display: flex;
    justify-content: space-between;
    align-items: end;
    gap: 20px;
    flex-wrap: wrap;
}

.events-filters__heading h2 {
    margin: 8px 0 0;
    color: #fff;
    font-size: 2rem;
}

.events-filters__count {
    color: #bfa9cf;
    font-size: 0.9rem;
}

.events-filters__years,
.events-filters__categories {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
}

.events-filters__years button,
.events-filters__categories button {
    padding: 10px 17px;
    border: 1px solid rgba(224, 157, 237, 0.25);
    border-radius: 999px;
    background: rgba(44, 24, 62, 0.8);
    color: #d9c6e6;
    font: inherit;
    font-size: 0.85rem;
    cursor: pointer;
    transition: 0.2s ease;
}

.events-filters button:hover,
.events-filters button.is-active {
    border-color: #e987d9;
    background: rgba(189, 68, 170, 0.25);
    color: #fff;
}

/* =========================================================
   YEAR
========================================================= */

.events-year {
    margin-bottom: 65px;
}

.events-year__header,
.events-year__title {
    display: flex;
    align-items: center;
    gap: 15px;
}

.events-year__header {
    justify-content: space-between;
    margin-bottom: 25px;
}

.events-year__title h2 {
    margin: 0;
    color: #fff;
    font-size: 2.3rem;
}

.events-year__sparkle {
    color: #e88edb;
    font-size: 1.5rem;
}

.events-year__line {
    width: 80px;
    height: 2px;
    background: linear-gradient(
        90deg,
        #e987d9,
        transparent
    );
}

.events-year__count {
    color: #bda7cd;
    font-size: 0.85rem;
}

/* =========================================================
   CARDS
========================================================= */

.events-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 24px;
}

.event-card {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border: 1px solid rgba(224, 157, 237, 0.22);
    border-radius: 22px;
    background: #24132f;
    transition:
        transform 0.25s ease,
        box-shadow 0.25s ease,
        border-color 0.25s ease;
}

.event-card:hover {
    transform: translateY(-5px);
    border-color: rgba(244, 146, 225, 0.55);
    box-shadow: 0 18px 40px rgba(208, 65, 167, 0.14);
}

.event-card__cover {
    position: relative;
    height: 210px;
    overflow: hidden;
    background: linear-gradient(
        135deg,
        #51235d,
        #1b1739
    );
}

.event-card__cover img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 0.35s ease;
}

.event-card:hover .event-card__cover img {
    transform: scale(1.05);
}

.event-card__placeholder {
    display: grid;
    place-items: center;
    height: 100%;
    font-size: 4rem;
}

.event-card__status {
    position: absolute;
    top: 15px;
    right: 15px;
    padding: 7px 12px;
    border-radius: 999px;
    background: rgba(14, 9, 24, 0.85);
    color: #fff;
    font-size: 0.75rem;
    font-weight: 800;
    backdrop-filter: blur(8px);
}

.event-card__status--upcoming {
    color: #8ff0d8;
}

.event-card__status--ongoing {
    color: #ffd18a;
}

.event-card__status--finished {
    color: #e9b5f0;
}

.event-card__content {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 14px;
    padding: 22px;
}

.event-card__category {
    color: #e8a0dc;
    font-size: 0.8rem;
    font-weight: 800;
}

.event-card__content h3 {
    margin: 0;
    color: #fff;
    font-size: 1.3rem;
}

.event-card__date {
    margin: 0;
    color: #cbb6d7;
    font-size: 0.85rem;
}

.event-card__description {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 4;
    margin: 0;
    color: #d7c8df;
    line-height: 1.7;
}

.event-card__meta {
    display: flex;
    gap: 15px;
    flex-wrap: wrap;
    margin-top: auto;
    color: #bfaacf;
    font-size: 0.8rem;
}

.event-card__button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    width: 100%;
    margin-top: 8px;
    padding: 13px 16px;
    border: 1px solid rgba(237, 132, 211, 0.45);
    border-radius: 12px;
    background: linear-gradient(
        135deg,
        rgba(172, 62, 159, 0.28),
        rgba(101, 49, 148, 0.3)
    );
    color: #fff;
    font: inherit;
    font-size: 0.85rem;
    font-weight: 800;
    cursor: pointer;
    transition: 0.2s ease;
}

.event-card__button:hover {
    background: linear-gradient(
        135deg,
        rgba(221, 77, 177, 0.5),
        rgba(131, 61, 182, 0.5)
    );
}

.event-card__button span {
    font-size: 1.2rem;
}

/* =========================================================
   RESPONSIVE
========================================================= */

@media (max-width: 1000px) {
    .events-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

@media (max-width: 650px) {
    .events-hero {
        min-height: 310px;
        padding: 65px 20px;
    }

    .events-container {
        width: min(100% - 28px, 1200px);
    }

    .events-stats {
        gap: 8px;
    }

    .events-stat {
        padding: 17px 8px;
    }

    .events-stat strong {
        font-size: 1.6rem;
    }

    .events-stat span {
        font-size: 0.7rem;
        text-align: center;
    }

    .events-grid {
        grid-template-columns: 1fr;
    }

    .events-year__title h2 {
        font-size: 1.8rem;
    }

    .events-year__line {
        width: 35px;
    }
}

@media (prefers-reduced-motion: reduce) {
    .event-card,
    .event-card__cover img,
    .events-filters button {
        transition: none;
    }
}
</style>
