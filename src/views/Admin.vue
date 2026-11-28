<script setup lang="ts">

import {
    computed,
    nextTick,
    onMounted,
    ref
} from "vue";

import {
    useRouter
} from "vue-router";


import "../assets/styles/pages/admin.css";
import AppLoader from "../components/ui/AppLoader.vue";


const loadingTab = ref(false);

/* =========================================================
   SERVICES
========================================================= */

import {
    getCurrentAdmin
} from "../services/admin.service";


import type {
    AdminProfile
} from "../services/admin.service";


/* =========================================================
   COMPONENTS
========================================================= */

import AdminSidebar from
    "../components/admin/AdminSidebar.vue";


import AdminDashboard from
    "../components/admin/AdminDashboard.vue";


import AdminPolls from
    "../components/admin/AdminPolls.vue";

import AdminEvents from "../components/admin/AdminEvents.vue";    

import AdminGames from
    "../components/admin/AdminGames.vue";


import AdminSuggestions from
    "../components/admin/AdminSuggestions.vue";


import AdminUsers from
    "../components/admin/AdminUsers.vue";


import AdminArtworks from
    "../components/admin/AdminArtworks.vue";


import AdminCards from
    "../components/admin/AdminCards.vue";

import ArtworkProtector from
    "../components/admin/ArtworkProtector.vue";


import AdminAnnouncements from
    "../components/admin/AdminAnnouncements.vue";


import AdminMessages from
    "../components/admin/AdminMessages.vue";


/* =========================================================
   TYPES
========================================================= */

type AdminTab =
    | "dashboard"
    | "polls"
    | "games"
    | "events"
    | "suggestions"
    | "users"
    | "artworks"
    | "artwork-protector"
    | "cards"
    | "announcements"
    | "messages";


interface AdminTabInfo {

    id:
        AdminTab;

    label:
        string;

    icon:
        string;

    description:
        string;

}


/* =========================================================
   ROUTER
========================================================= */

const router =
    useRouter();


/* =========================================================
   STATE
========================================================= */

const admin =
    ref<AdminProfile | null>(
        null
    );


const loading =
    ref(
        true
    );


const errorMessage =
    ref(
        ""
    );


const activeTab =
    ref<AdminTab>(
        "dashboard"
    );


/* =========================================================
   TABS
========================================================= */

const tabs:
    AdminTabInfo[] = [

        {
            id:
                "dashboard",

            label:
                "Dashboard",

            icon:
                "📊",

            description:
                "Vue d'ensemble de ton administration."
        },

        {
            id:
                "polls",

            label:
                "Sondages",

            icon:
                "🗳️",

            description:
                "Crée et gère les sondages de la communauté."
        },

        {
            id:
                "games",

            label:
                "Jeux",

            icon:
                "🎮",

            description:
                "Gère ta bibliothèque de jeux et les jeux disponibles dans les sondages."
        },

        {
            id:
                "events",

            label:
                "Événements",

            icon:
                "📅",

            description:
                "Crée et gère les événements de la communauté."
        },

        {
            id:
                "suggestions",

            label:
                "Suggestions",

            icon:
                "💡",

            description:
                "Consulte et modère les suggestions des POUP."
        },

        {
            id:
                "users",

            label:
                "Utilisateurs",

            icon:
                "🐙",

            description:
                "Consulte les comptes POUP et leurs rôles."
        },

        {
            id:
                "artworks",

            label:
                "Arts & Crédits",

            icon:
                "🎨",

            description:
                "Ajoute et organise les créations affichées dans les crédits."
        },

        {
            id:
                "artwork-protector",

            label:
                "Protection des arts",

            icon:
                "🛡️",

            description:
                "Génère des versions protégées de tes illustrations avec ton watermark."
        },

        {
            id:
                "cards",

            label:
                "Cartes",

            icon:
                "🃏",

            description:
                "Crée et gère les cartes de collection Couaxia."
        },

        {
            id:
                "announcements",

            label:
                "Annonces",

            icon:
                "🔔",

            description:
                "Crée et gère les annonces et notifications affichées sur le site."
        },

        {
            id:
                "messages",

            label:
                "Messages",

            icon:
                "📬",

            description:
                "Consulte et gère les demandes reçues depuis la page de contact."
        }

    ];


/* =========================================================
   COMPUTED
========================================================= */

const hasAdminAccess =
    computed(
        () =>
            Boolean(
                admin.value
            )
    );


/* =========================================================
   CURRENT TAB
========================================================= */

const currentTab =
    computed<AdminTabInfo>(
        () => {

            return (
                tabs.find(
                    tab =>
                        tab.id
                        ===
                        activeTab.value
                )
                ??
                tabs[0]
            );

        }
    );


/* =========================================================
   ADMIN DISPLAY NAME
========================================================= */

const adminDisplayName =
    computed(
        () => {

            if (
                !admin.value
            ) {

                return "Admin";

            }


            return (
                admin.value.display_name
                ||
                admin.value.username
                ||
                "Admin"
            );

        }
    );


/* =========================================================
   ADMIN AVATAR
========================================================= */

const adminAvatar =
    computed(
        () =>
            admin.value?.avatar_url
            ??
            null
    );


/* =========================================================
   ADMIN INITIAL
========================================================= */

const adminInitial =
    computed(
        () => {

            const name =
                adminDisplayName.value
                    .trim();


            if (
                !name
            ) {

                return "A";

            }


            return name
                .charAt(
                    0
                )
                .toUpperCase();

        }
    );


/* =========================================================
   LOAD ADMIN
========================================================= */

async function loadAdmin() {

    loading.value =
        true;


    errorMessage.value =
        "";


    try {

        admin.value =
            await getCurrentAdmin();


        if (
            !admin.value
        ) {

            errorMessage.value =
                "Tu n'as pas les droits administrateur.";

        }

    }
    catch (
        error
    ) {

        console.error(
            "Erreur chargement admin :",
            error
        );


        errorMessage.value =
            error instanceof Error

                ? error.message

                : "Impossible de charger l'espace administration.";

    }
    finally {

        loading.value =
            false;

    }

}


/* =========================================================
   CHANGE TAB
========================================================= */

async function changeTab(tab: AdminTab) {
    if (activeTab.value === tab || loadingTab.value) {
        return;
    }

    loadingTab.value = true;

    try {
        await nextTick();

        activeTab.value = tab;

        await nextTick();

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    } finally {
        loadingTab.value = false;
    }
}


/* =========================================================
   BACK TO SITE
========================================================= */

async function backToSite() {

    await router.push({

        name:
            "home"

    });

}


/* =========================================================
   GO TO PROFILE
========================================================= */

async function goToProfile() {

    await router.push({

        name:
            "profile"

    });

}


/* =========================================================
   RELOAD ADMIN
========================================================= */

async function reloadAdmin() {

    await loadAdmin();

}


/* =========================================================
   MOUNT
========================================================= */

onMounted(
    loadAdmin
);

</script>


<template>

    <main
        class="admin-page"
    >

        <!-- =================================================
             LOADING
        ================================================== -->

        <AppLoader
            v-if="loading"
            text="Chargement de l'administration..."
            size="large"
            overlay
        />

        <!-- =================================================
             ACCESS DENIED
        ================================================== -->

        <section
            v-else-if="
                !hasAdminAccess
            "
            class="
                admin-state
                admin-state--error
            "
        >

            <span
                class="admin-state__icon"
                aria-hidden="true"
            >
                🔒
            </span>


            <strong>
                Accès refusé
            </strong>


            <p>
                {{
                    errorMessage
                    ||
                    "Cette page est réservée aux administrateurs."
                }}
            </p>


            <div
                class="admin-state__actions"
            >

                <button
                    type="button"
                    class="
                        admin-button
                        admin-button--secondary
                    "
                    @click="
                        reloadAdmin
                    "
                >
                    ↻ Réessayer
                </button>


                <button
                    type="button"
                    class="
                        admin-button
                        admin-button--primary
                    "
                    @click="
                        backToSite
                    "
                >
                    Retour au site
                </button>

            </div>

        </section>


        <!-- =================================================
             ADMIN APP
        ================================================== -->

        <div
            v-else-if="admin"
            class="admin-layout"
        >

            <!-- =============================================
                 SIDEBAR
            ============================================== -->

            <AdminSidebar

                :active-tab="
                    activeTab
                "

                @change-tab="
                    changeTab
                "

                @go-profile="
                    goToProfile
                "

                @go-home="
                    backToSite
                "

            />


            <!-- =============================================
                 MAIN
            ============================================== -->

            <section
                class="admin-main"
            >

                <!-- =========================================
                     TOPBAR
                ========================================== -->

                <header
                    class="admin-topbar"
                >

                    <div
                        class="admin-topbar__title"
                    >

                        <span
                            class="admin-topbar__eyebrow"
                        >

                            {{
                                currentTab.icon
                            }}

                            ADMINISTRATION

                        </span>


                        <h1>
                            {{
                                currentTab.label
                            }}
                        </h1>


                        <p
                            class="
                                admin-topbar__description
                            "
                        >
                            {{
                                currentTab.description
                            }}
                        </p>

                    </div>


                    <!-- =====================================
                         ADMIN PROFILE
                    ====================================== -->

                    <button
                        type="button"
                        class="
                            admin-topbar__profile
                        "
                        title="Ouvrir mon profil"
                        @click="
                            goToProfile
                        "
                    >

                        <div
                            class="
                                admin-topbar__avatar
                            "
                        >

                            <img
                                v-if="
                                    adminAvatar
                                "
                                :src="
                                    adminAvatar
                                "
                                :alt="
                                    `Avatar de ${adminDisplayName}`
                                "
                            >


                            <span
                                v-else
                                aria-hidden="true"
                            >
                                {{
                                    adminInitial
                                }}
                            </span>

                        </div>


                        <div
                            class="
                                admin-topbar__profile-text
                            "
                        >

                            <strong>
                                {{
                                    adminDisplayName
                                }}
                            </strong>


                            <span>
                                @{{ admin.username }}
                            </span>

                        </div>


                        <span
                            class="
                                admin-topbar__role
                            "
                        >
                            ADMIN
                        </span>

                    </button>

                </header>


                <!-- =========================================
                     GLOBAL ERROR
                ========================================== -->

                <div
                    v-if="
                        errorMessage
                    "
                    class="
                        admin-message
                        admin-message--error
                    "
                >

                    <span
                        aria-hidden="true"
                    >
                        ⚠️
                    </span>


                    <span>
                        {{
                            errorMessage
                        }}
                    </span>

                </div>


                <!-- =========================================
                     CONTENT
                ========================================== -->

                <div class="admin-content">

                    <!-- LOADER DES RUBRIQUES -->

                    <AppLoader
                        v-if="loadingTab"
                        text="Chargement de la rubrique..."
                        size="large"
                    />

                    <!-- DASHBOARD -->

                    <AdminDashboard
                        v-else-if="activeTab === 'dashboard'"
                    />

                    <!-- SONDAGES -->

                    <AdminPolls
                        v-else-if="activeTab === 'polls'"
                    />

                    <!-- JEUX -->

                    <AdminGames
                        v-else-if="activeTab === 'games'"
                    />

                     <!-- ÉVÉNEMENTS -->

                    <AdminEvents
                        v-else-if="activeTab === 'events'"
                    />
                
                    <!-- SUGGESTIONS -->

                    <AdminSuggestions
                        v-else-if="activeTab === 'suggestions'"
                    />

                    <!-- UTILISATEURS -->

                    <AdminUsers
                        v-else-if="activeTab === 'users'"
                    />

                    <!-- ARTS & CRÉDITS -->

                    <AdminArtworks
                        v-else-if="activeTab === 'artworks'"
                    />

                    <!-- PROTECTION DES ARTS -->

                    <ArtworkProtector
                        v-else-if="activeTab === 'artwork-protector'"
                    />

                    <!-- CARTES -->

                    <AdminCards
                        v-else-if="activeTab === 'cards'"
                    />

                    <!-- ANNONCES -->

                    <AdminAnnouncements
                        v-else-if="activeTab === 'announcements'"
                    />

                    <!-- MESSAGES -->

                    <AdminMessages
                        v-else-if="activeTab === 'messages'"
                    />

                    <!-- SECTION INCONNUE -->

                    <section
                        v-else
                        class="admin-empty"
                    >

                        <span>🐙</span>

                        <strong>
                            Section inconnue
                        </strong>

                        <p>
                            Cette section de l'administration
                            n'existe pas.
                        </p>

                        <button
                            type="button"
                            class="admin-button admin-button--primary"
                            @click="changeTab('dashboard')"
                        >
                            Retour au dashboard
                        </button>

                    </section>

                </div>

            </section>

        </div>

    </main>

</template>