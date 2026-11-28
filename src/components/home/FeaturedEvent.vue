<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { getPublishedEvents } from "../../services/events.service";
import type { CouaxiaEvent, EventCategory } from "../../services/events.service";

const events = ref<CouaxiaEvent[]>([]);
const loading = ref(true);
const error = ref(false);

const categories: Record<EventCategory, { label: string; icon: string }> = {
    contest: { label: "Concours", icon: "🏆" },
    collaboration: { label: "Collaboration", icon: "🤝" },
    convention: { label: "Convention", icon: "🎪" },
    community: { label: "Communauté", icon: "🐙" },
    other: { label: "Événement", icon: "✨" }
};

function todayISO(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function endOf(event: CouaxiaEvent): string {
    return event.end_date || event.start_date;
}

const featuredEvent = computed<CouaxiaEvent | null>(() => {
    const today = todayISO();
    const ongoing = events.value
        .filter(e => e.start_date <= today && endOf(e) >= today)
        .sort((a, b) => a.start_date.localeCompare(b.start_date));
    if (ongoing.length) return ongoing[0] ?? null;

    const upcoming = events.value
        .filter(e => e.start_date > today)
        .sort((a, b) => a.start_date.localeCompare(b.start_date));
    if (upcoming.length) return upcoming[0] ?? null;

    const finished = events.value
        .filter(e => endOf(e) < today)
        .sort((a, b) => endOf(b).localeCompare(endOf(a)));
    return finished[0] ?? null;
});

const category = computed(() => {
    const value = featuredEvent.value?.category;
    return value ? categories[value] ?? categories.other : categories.other;
});

const status = computed(() => {
    const e = featuredEvent.value;
    if (!e) return "finished";
    const today = todayISO();
    if (e.start_date > today) return "upcoming";
    if (endOf(e) >= today) return "ongoing";
    return "finished";
});

const statusLabel = computed(() => ({
    upcoming: "À venir",
    ongoing: "En cours",
    finished: "Terminé"
}[status.value]));

function formatDate(date: string): string {
    const parsed = new Date(`${date}T12:00:00`);
    return Number.isNaN(parsed.getTime())
        ? "Date à définir"
        : new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" }).format(parsed);
}

const formattedDates = computed(() => {
    const e = featuredEvent.value;
    if (!e) return "";
    if (!e.end_date || e.end_date === e.start_date) return formatDate(e.start_date);
    return `${formatDate(e.start_date)} — ${formatDate(e.end_date)}`;
});

onMounted(async () => {
    try {
        events.value = await getPublishedEvents();
    } catch (err) {
        console.error("Erreur chargement événement à la une :", err);
        error.value = true;
    } finally {
        loading.value = false;
    }
});
</script>

<template>
    <section
        v-if="!loading && !error && featuredEvent"
        class="home-section page-section featured-events-section"
        aria-labelledby="featured-events-title"
    >
        <div class="home-section__header">
            <div>
                <h2 id="featured-events-title" class="home-section__heading">Événements</h2>
                <p class="home-section__subtitle">
                    Retrouve mes participations, mes prochaines aventures et mes souvenirs !
                </p>
            </div>
        </div>

        <div class="featured-events-panel">
            <div class="featured-events-panel__heading">
                <span class="featured-events-panel__eyebrow">ÉVÉNEMENTS</span>
                <h3>Mon événement à la une</h3>
                <span class="featured-events-panel__sparkle" aria-hidden="true">✦</span>
            </div>

            <article class="featured-events-card">
                <div class="featured-events-card__visual">
                    <img
                        v-if="featuredEvent.cover_image"
                        :src="featuredEvent.cover_image"
                        :alt="`Affiche de ${featuredEvent.title}`"
                        loading="lazy"
                    />
                    <div v-else class="featured-events-card__placeholder" aria-hidden="true">
                        {{ category.icon }}
                    </div>
                    <span class="featured-events-card__status" :class="`is-${status}`">
                        {{ statusLabel }}
                    </span>
                </div>

                <div class="featured-events-card__content">
                    <span class="featured-events-card__category">
                        {{ category.icon }} {{ category.label }}
                    </span>
                    <h4>{{ featuredEvent.title }}</h4>
                    <p class="featured-events-card__date">📅 {{ formattedDates }}</p>
                    <p v-if="featuredEvent.description" class="featured-events-card__description">
                        {{ featuredEvent.description }}
                    </p>

                    <div class="featured-events-card__actions">
                        <RouterLink
                            :to="{ name: 'event-detail', params: { slug: featuredEvent.slug } }"
                            class="featured-events-card__primary"
                        >
                            Découvrir l'événement <span aria-hidden="true">→</span>
                        </RouterLink>
                        <RouterLink to="/evenements" class="featured-events-card__secondary">
                            Voir tous les événements <span aria-hidden="true">→</span>
                        </RouterLink>
                    </div>
                </div>
            </article>
        </div>
    </section>
</template>

<style scoped>
.featured-events-section { color: var(--header-text, #fff); }
.featured-events-panel {
    padding: clamp(20px, 3vw, 36px);
    border: 1px solid rgba(196, 87, 235, .36);
    border-radius: 30px;
    background: linear-gradient(120deg, #300744 0%, #460b56 55%, #310843 100%);
    box-shadow: 0 15px 40px rgba(12, 0, 25, .22);
}
.featured-events-panel__heading {
    display: flex;
    align-items: center;
    gap: 20px;
    flex-wrap: wrap;
    margin: 0 0 25px;
}
.featured-events-panel__eyebrow {
    font: 800 .72rem/1.4 monospace;
    letter-spacing: .2em;
    color: #22f2ef;
}
.featured-events-panel__heading h3 {
    margin: 0;
    color: #fff;
    font-size: clamp(1.6rem, 3vw, 2.5rem);
    line-height: 1.2;
}
.featured-events-panel__sparkle { color: #ff8fe2; font-size: 1.5rem; }
.featured-events-card {
    display: grid;
    grid-template-columns: minmax(0, 44%) minmax(0, 1fr);
    overflow: hidden;
    border: 1px solid rgba(173, 65, 215, .28);
    border-radius: 24px;
    background: #21072f;
}
.featured-events-card__visual {
    position: relative;
    min-height: 350px;
    background: radial-gradient(circle at center, #672177, #23072f);
}
.featured-events-card__visual img {
    display: block;
    width: 100%;
    height: 100%;
    position: absolute;
    inset: 0;
    object-fit: contain;
}
.featured-events-card__placeholder {
    display: grid;
    place-items: center;
    min-height: 350px;
    font-size: 6rem;
}
.featured-events-card__status {
    position: absolute;
    top: 18px;
    left: 18px;
    padding: 8px 14px;
    border: 1px solid rgba(255,255,255,.18);
    border-radius: 999px;
    background: rgba(19, 5, 30, .9);
    color: #f5c5ef;
    font-size: .78rem;
    font-weight: 800;
}
.featured-events-card__status.is-upcoming { color: #9ff6df; }
.featured-events-card__status.is-ongoing { color: #ffe29c; }
.featured-events-card__content {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    min-width: 0;
    gap: 16px;
    padding: clamp(24px, 4vw, 55px);
}
.featured-events-card__category { color: #f8a7e7; font-size: .85rem; font-weight: 800; }
.featured-events-card__content h4 {
    margin: 0;
    color: #fff;
    font-size: clamp(1.6rem, 2.8vw, 2.5rem);
    line-height: 1.2;
    overflow-wrap: anywhere;
}
.featured-events-card__date { margin: 0; color: #efbce9; font-weight: 700; }
.featured-events-card__description {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 4;
    overflow: hidden;
    margin: 0;
    color: #e5d4ee;
    line-height: 1.75;
    white-space: pre-line;
}
.featured-events-card__actions { display: flex; flex-direction: column; gap: 12px; width: 100%; margin-top: 12px; }
.featured-events-card__primary,
.featured-events-card__secondary {
    display: inline-flex;
    justify-content: center;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 48px;
    padding: 12px 18px;
    border-radius: 999px;
    box-sizing: border-box;
    font-weight: 800;
    text-decoration: none;
    text-align: center;
    transition: transform .2s ease, background .2s ease, filter .2s ease;
}
.featured-events-card__primary { background: #f0eaf4; color: #69009d; }
.featured-events-card__secondary { border: 1px solid rgba(243, 172, 232, .55); color: #f7d6f2; background: rgba(128, 37, 151, .2); }
.featured-events-card__primary:hover,
.featured-events-card__secondary:hover { transform: translateY(-2px); filter: brightness(1.1); }
@media (max-width: 850px) {
    .featured-events-card { grid-template-columns: 1fr; }
    .featured-events-card__visual, .featured-events-card__placeholder { min-height: 290px; }
}
@media (max-width: 600px) {
    .featured-events-panel { padding: 16px; border-radius: 22px; }
    .featured-events-card { border-radius: 16px; }
    .featured-events-card__visual, .featured-events-card__placeholder { min-height: 230px; }
    .featured-events-panel__heading { gap: 10px; }
}
@media (prefers-reduced-motion: reduce) {
    .featured-events-card__primary, .featured-events-card__secondary { transition: none; }
}
</style>
