// ===================================
// CREATOREARN - MAIN JAVASCRIPT
// ===================================


// ===================================
// 1. DARK AND LIGHT MODE
// ===================================

const themeButton = document.querySelector("#theme-toggle");

themeButton.addEventListener("click", function() {
    document.body.classList.toggle("dark");

    themeButton.textContent =
        document.body.classList.contains("dark")
        ? "☀️ Change Theme"
        : "🌙 Change Theme";
});


// ===================================
// 2. PAGE NAVIGATION
// ===================================

const navigationLinks = document.querySelectorAll("[data-page]");
const pageTitle = document.querySelector("#page-title");
const pageTagline = document.querySelector("#page-tagline");
const backButton = document.querySelector("#back-btn");
const reelsFeed = document.querySelector("#reels-feed");

let reelsScroll = 0;

const pageTitles = {
    Home: "Welcome to CreatorEarn!",
    Reels: "Reels",
    Create: "Create Your Video",
    Edit: "Edit Your Video",
    Uploading: "Review Your Upload",
    Earn: "Earn Rewards",
    Wallet: "My Wallet",
    Profile: "My Profile"
};

function showPage(pageId, title, navName) {

    const reelsPage = document.getElementById("reels-page");

    if (reelsPage && reelsPage.classList.contains("active")) {
        reelsScroll = reelsFeed.scrollTop;
    }

    document.querySelectorAll(".page-content").forEach(function(page) {
        page.classList.remove("active");
    });

    document.getElementById(pageId).classList.add("active");

    if (pageId === "wallet-page") loadWithdrawals(true);

    pageTitle.textContent = title;
    pageTagline.hidden = pageId !== "home-page";
    backButton.hidden = pageId !== "creator-profile-page";

    document.body.classList.toggle("reels-mode", pageId === "reels-page");

    if (pageId !== "captcha-page") stopCaptchaTimer();

    document.querySelectorAll("video").forEach(function(video) {
        video.pause();
    });

    navigationLinks.forEach(function(link) {
        link.classList.toggle("active", link.dataset.page === navName);
    });

    if (pageId === "reels-page") {
        reelsFeed.scrollTop = reelsScroll;
        loadReels();
    }

    document.body.classList.toggle("reels-open", pageId === "reels-page");

    window.scrollTo({ top: 0, behavior: "smooth" });
}

function openPage(pageName) {

    const pageId = pageName.toLowerCase() + "-page";

    if (!document.getElementById(pageId)) {
        console.error("Page not found: " + pageName);
        return;
    }

    showPage(pageId, pageTitles[pageName] || pageName, pageName);
}

navigationLinks.forEach(function(link) {
    link.addEventListener("click", function(event) {
        event.preventDefault();
        openPage(link.dataset.page);
    });
});

backButton.addEventListener("click", function() {
    openPage("Reels");
});

const mobileNav = document.querySelector(".mobile-nav");

function setNavHeight() {
    if (!mobileNav) return;

    document.documentElement.style.setProperty(
        "--nav-h",
        mobileNav.offsetHeight + "px"
    );
}

setNavHeight();
window.addEventListener("resize", setNavHeight);
window.addEventListener("load", setNavHeight);


// ===================================
// 3. CREATORS
// ===================================

const creators = {
    alexgamer: {
        name: "Alex Gamer",
        handle: "@AlexGamer",
        emoji: "🎮",
        colors: ["#7656e8", "#202033"],
        bio: "Gaming clips, tips and live reactions. 🎮",
        caption: "Epic gaming moments! 🎮",
        likes: 248,
        followers: 120,
        following: 48,
        posts: [
            { emoji: "🎮", title: "Last-second win" },
            { emoji: "🕹️", title: "Top 5 retro games" },
            { emoji: "🏆", title: "Tournament recap" }
        ]
    },
    mayacreates: {
        name: "Maya Creates",
        handle: "@MayaCreates",
        emoji: "🎨",
        colors: ["#e8569a", "#4a2c8a"],
        bio: "Digital artist sharing colourful ideas. ✨",
        caption: "Sharing my creativity! ✨",
        likes: 512,
        followers: 85,
        following: 63,
        posts: [
            { emoji: "🎨", title: "Sunset painting" },
            { emoji: "🖌️", title: "Brush tips" },
            { emoji: "✨", title: "Sketchbook tour" },
            { emoji: "🌈", title: "Colour mixing" }
        ]
    },
    chefrohan: {
        name: "Chef Rohan",
        handle: "@ChefRohan",
        emoji: "🍳",
        colors: ["#f08a24", "#7a2e12"],
        bio: "Home cooking in under 20 minutes. 🍳",
        caption: "Butter paneer in 15 minutes 🍛",
        likes: 87,
        followers: 342,
        following: 120,
        posts: [
            { emoji: "🍛", title: "Butter paneer" },
            { emoji: "🥘", title: "One-pot biryani" }
        ]
    },
    travelwithnia: {
        name: "Travel With Nia",
        handle: "@TravelWithNia",
        emoji: "✈️",
        colors: ["#1ba1c9", "#1b2a6b"],
        bio: "Budget travel across India. ✈️",
        caption: "Sunrise at Jaisalmer 🌅",
        likes: 1203,
        followers: 57,
        following: 211,
        posts: [
            { emoji: "🌅", title: "Jaisalmer sunrise" },
            { emoji: "🏔️", title: "Manali on a budget" },
            { emoji: "🚂", title: "Train journey" }
        ]
    }
};

function formatCount(number) {
    if (number >= 10000) {
        return (number / 1000).toFixed(1).replace(".0", "") + "K";
    }

    return number.toLocaleString("en-US");
}


// ===================================
// 4. SAVED DATA
// ===================================

let followedCreators = JSON.parse(
    localStorage.getItem("followedCreators") || "{}"
);

let likedReels = JSON.parse(
    localStorage.getItem("likedReels") || "{}"
);

const comments = JSON.parse(
    localStorage.getItem("reelComments") || "{}"
);


// ===================================
// 5. REELS FEED
// ===================================

function buildReel(key) {

    const creator = creators[key];

    const reel = document.createElement("article");
    reel.className = "reel";
    reel.dataset.creator = key;
    reel.dataset.reelId = "reel-" + key;

    reel.innerHTML =
        '<div class="reel-video">' +
            '<span class="reel-emoji">' + creator.emoji + '</span>' +
            '<p>Reel preview</p>' +
            '<div class="heart-pop">❤️</div>' +
        '</div>' +

        '<div class="reel-side">' +
            '<button class="side-btn" data-action="like" aria-label="Like">' +
                '<span class="icon">🤍</span><span class="like-count"></span>' +
            '</button>' +
            '<button class="side-btn" data-action="comments" aria-label="Comments">' +
                '<span class="icon">💬</span><span class="comment-count"></span>' +
            '</button>' +
        '</div>' +

        '<div class="reel-info">' +
            '<div class="creator-row">' +
                '<div class="creator-info" data-action="profile">' +
                    '<div class="creator-avatar"></div><strong></strong>' +
                '</div>' +
                '<button class="follow-btn" data-action="follow"></button>' +
            '</div>' +
            '<p class="reel-caption"></p>' +
        '</div>' +

        '<div class="comment-panel" hidden>' +
            '<div class="comment-head">' +
                '<strong>Comments</strong>' +
                '<button class="close-btn" data-action="close-comments" aria-label="Close comments">✕</button>' +
            '</div>' +
            '<ul class="comment-list"></ul>' +
            '<form class="comment-form">' +
                '<input type="text" maxlength="200" placeholder="Add a comment...">' +
                '<button type="submit">Post</button>' +
            '</form>' +
        '</div>';

    const video = reel.querySelector(".reel-video");
    video.style.setProperty("--g1", creator.colors[0]);
    video.style.setProperty("--g2", creator.colors[1]);

    reel.querySelector(".creator-avatar").textContent = creator.name.charAt(0);
    reel.querySelector(".creator-info strong").textContent = creator.handle;
    reel.querySelector(".reel-caption").textContent = creator.caption;

    renderComments(reel);
    updateReelUI(reel);

    return reel;
}

function renderComments(reel) {

    const list = reel.querySelector(".comment-list");
    const items = comments[reel.dataset.reelId] || [];

    list.textContent = "";

    if (items.length === 0) {
        const empty = document.createElement("li");
        empty.className = "no-comments";
        empty.textContent = "No comments yet. Be the first!";
        list.appendChild(empty);
        return;
    }

    items.forEach(function(text) {
        const item = document.createElement("li");
        const who = document.createElement("strong");

        who.textContent = "You ";
        item.append(who, document.createTextNode(text));
        list.appendChild(item);
    });

    list.scrollTop = list.scrollHeight;
}

function updateReelUI(reel) {

    const key = reel.dataset.creator;
    const reelId = reel.dataset.reelId;

    const isLiked = likedReels[reelId] === true;
    const isFollowing = followedCreators[key] === true;

    const likeButton = reel.querySelector('[data-action="like"]');

    likeButton.querySelector(".icon").textContent =
        isLiked ? "❤️" : "🤍";

    likeButton.querySelector(".like-count").textContent =
        formatCount(creators[key].likes + (isLiked ? 1 : 0));

    reel.querySelector(".comment-count").textContent =
        (comments[reelId] || []).length;

    const followButton = reel.querySelector('[data-action="follow"]');

    followButton.textContent = isFollowing ? "Following" : "Follow";
    followButton.classList.toggle("following", isFollowing);
}

function toggleLike(reel) {

    const reelId = reel.dataset.reelId;

    likedReels[reelId] = !likedReels[reelId];

    localStorage.setItem("likedReels", JSON.stringify(likedReels));

    updateReelUI(reel);
}

function toggleFollow(key) {

    followedCreators[key] = !followedCreators[key];

    localStorage.setItem(
        "followedCreators",
        JSON.stringify(followedCreators)
    );

    updateFollowUI();
}

function updateFollowUI() {

    document.querySelectorAll(".reel:not([data-real-id])").forEach(function(reel) {
        updateReelUI(reel);
    });

    updateCreatorProfileUI();
    updateOwnProfileCounts();
}

reelsFeed.addEventListener("click", function(event) {

    const control = event.target.closest("[data-action]");
    if (!control) return;

    const reel = control.closest(".reel");
    if (!reel) return;

    const key = reel.dataset.creator;
    const action = control.dataset.action;

    if (action === "like") {
        toggleLike(reel);
    } else if (action === "follow") {
        toggleFollow(key);
    } else if (action === "profile") {
        openCreatorProfile(key);
    } else if (action === "comments") {
        const panel = reel.querySelector(".comment-panel");
        panel.hidden = !panel.hidden;
    } else if (action === "close-comments") {
        reel.querySelector(".comment-panel").hidden = true;
    }
});

reelsFeed.addEventListener("dblclick", function(event) {

    const video = event.target.closest(".reel-video");
    if (!video) return;

    const reel = video.closest(".reel");

    if (reel.dataset.realId) return;

    if (likedReels[reel.dataset.reelId] !== true) {
        toggleLike(reel);
    }

    const heart = video.querySelector(".heart-pop");

    heart.classList.remove("show");
    void heart.offsetWidth;
    heart.classList.add("show");
});

reelsFeed.addEventListener("submit", function(event) {

    event.preventDefault();

    const form = event.target.closest(".comment-form");
    if (!form) return;

    const reel = form.closest(".reel");

    if (reel.dataset.realId) return;

    const input = form.querySelector("input");
    const text = input.value.trim();

    if (!text) return;

    const reelId = reel.dataset.reelId;

    comments[reelId] = (comments[reelId] || []).concat(text);

    localStorage.setItem("reelComments", JSON.stringify(comments));

    input.value = "";

    renderComments(reel);
    updateReelUI(reel);
});

Object.keys(creators).forEach(function(key) {
    reelsFeed.appendChild(buildReel(key));
});


// ===================================
// 5B. REAL REELS FROM THE DATABASE
// Videos that users publish appear here
// ===================================

let realReelsSignature = "";
let realReelsCount = 0;
let reelsMuted = false;
let reelsObserver = null;
let reelToastTimer = null;

function showReelToast(message) {

    let toast = document.querySelector("#reel-toast");

    if (!toast) {
        toast = document.createElement("div");
        toast.id = "reel-toast";
        document.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.hidden = false;

    clearTimeout(reelToastTimer);
    reelToastTimer = setTimeout(function() { toast.hidden = true; }, 2200);
}

function reelsSignatureOf(list) {
    return JSON.stringify(list.map(function(r) {
        return [r.id, r.likes, r.liked, r.comments, r.comments_off,
                r.hide_likes, r.caption, r.is_mine, r.display_name, r.is_following];
    }));
}

function updateRealReelUI(reel) {

    const r = reel._data;

    const likeButton = reel.querySelector('[data-ract="like"]');
    likeButton.querySelector(".icon").textContent = r.liked ? "❤️" : "🤍";

    let likeText = "";

    if (!r.hide_likes) {
        likeText = formatCount(r.likes);
    } else if (r.is_mine) {
        likeText = formatCount(r.likes) + " 🙈";
    }

    likeButton.querySelector(".like-count").textContent = likeText;

    const commentButton = reel.querySelector('[data-ract="comments"]');
    commentButton.querySelector(".icon").textContent = r.comments_off ? "🚫" : "💬";
    commentButton.querySelector(".comment-count").textContent =
        r.comments_off ? "Off" : r.comments;

    reel.querySelector('[data-ract="mute"] .icon').textContent =
        reelsMuted ? "🔇" : "🔊";

    const followButton = reel.querySelector('[data-ract="follow"]');

    followButton.hidden = !!r.is_mine;
    followButton.textContent = r.is_following ? "Following" : "Follow";
    followButton.classList.toggle("following", !!r.is_following);
}

function buildRealReel(r) {

    const reel = document.createElement("article");
    reel.className = "reel real-reel";
    reel.dataset.realId = r.id;
    reel._data = r;

    reel.innerHTML =
        '<div class="reel-video real-video">' +
            '<video loop playsinline preload="metadata"></video>' +
            '<span class="real-pause">▶</span>' +
            '<div class="heart-pop">❤️</div>' +
        '</div>' +

        '<div class="reel-side">' +
            '<button class="side-btn" data-ract="like" aria-label="Like">' +
                '<span class="icon">🤍</span><span class="like-count"></span>' +
            '</button>' +
            '<button class="side-btn" data-ract="comments" aria-label="Comments">' +
                '<span class="icon">💬</span><span class="comment-count"></span>' +
            '</button>' +
            '<button class="side-btn" data-ract="mute" aria-label="Sound">' +
                '<span class="icon">🔊</span>' +
            '</button>' +
        '</div>' +

        '<div class="reel-info">' +
            '<div class="creator-row">' +
                '<div class="creator-info" data-ract="profile">' +
                    '<div class="creator-avatar"></div><strong></strong>' +
                '</div>' +
                '<button class="follow-btn" data-ract="follow"></button>' +
            '</div>' +
            '<p class="reel-caption"></p>' +
        '</div>' +

        '<div class="comment-panel" hidden>' +
            '<div class="comment-head">' +
                '<strong>Comments</strong>' +
                '<button class="close-btn" data-ract="close-comments" aria-label="Close comments">✕</button>' +
            '</div>' +
            '<ul class="comment-list"></ul>' +
            '<form class="comment-form">' +
                '<input type="text" maxlength="500" placeholder="Add a comment...">' +
                '<button type="submit">Post</button>' +
            '</form>' +
        '</div>';

    const reelVideo = reel.querySelector("video");
    reelVideo.src = API_URL + r.video_url + "#t=0.1";
    applyVideoLook(reelVideo, r);
    reelVideo.muted = reelsMuted;

    reelVideo.addEventListener("play", function() {
        reel.querySelector(".real-video").classList.remove("paused");
    });

    reelVideo.addEventListener("pause", function() {
        reel.querySelector(".real-video").classList.add("paused");
    });

    const name = r.profile_username || r.username;
    const avatar = reel.querySelector(".creator-avatar");

    if (r.profile_photo) {
        const img = document.createElement("img");
        img.src = r.profile_photo;
        img.alt = "";
        avatar.appendChild(img);
        avatar.classList.add("has-photo");
    } else {
        avatar.textContent = String(r.display_name || r.username || "?").charAt(0).toUpperCase();
    }

    reel.querySelector(".creator-info strong").textContent = "@" + name;

    const caption = reel.querySelector(".reel-caption");
    caption.textContent = r.caption;
    caption.hidden = !r.caption;

    updateRealReelUI(reel);

    return reel;
}

function playRealReel(video) {

    video.muted = reelsMuted;

    const attempt = video.play();

    if (attempt) {
        attempt.catch(function() {

            // The browser blocks autoplay with sound until the user taps.
            reelsMuted = true;
            video.muted = true;

            document.querySelectorAll(".real-reel").forEach(updateRealReelUI);

            video.play().catch(function() {});
        });
    }
}

function setupReelsObserver() {

    if (reelsObserver) reelsObserver.disconnect();

    reelsObserver = new IntersectionObserver(function(entries) {

        entries.forEach(function(entry) {

            const video = entry.target.querySelector("video");

            const pageOpen = document
                .getElementById("reels-page")
                .classList.contains("active");

            if (entry.isIntersecting && entry.intersectionRatio >= 0.6 && pageOpen) {

                // Only one reel plays at a time.
                reelsFeed.querySelectorAll(".real-reel video").forEach(function(other) {
                    if (other !== video) other.pause();
                });

                playRealReel(video);

            } else {

                video.pause();

                if (!entry.isIntersecting) {
                    video.currentTime = 0;
                }
            }
        });

    }, { root: reelsFeed, threshold: [0, 0.6, 1] });

    reelsFeed.querySelectorAll(".real-reel").forEach(function(reel) {
        reelsObserver.observe(reel);
    });
}

function renderRealReels(list) {

    if (reelsObserver) reelsObserver.disconnect();

    reelsFeed.querySelectorAll(".real-reel").forEach(function(reel) {
        const video = reel.querySelector("video");
        video.pause();
        video.removeAttribute("src");
        video.load();
        reel.remove();
    });

    const nodes = list.map(buildRealReel);

    reelsFeed.prepend.apply(reelsFeed, nodes);

    if (reelsFeed.scrollTop > 0 && nodes.length !== realReelsCount) {
        reelsFeed.scrollTop += (nodes.length - realReelsCount) * reelsFeed.clientHeight;
    }

    realReelsCount = nodes.length;

    setupReelsObserver();
}

async function loadReels(force) {

    try {

        const user = getUser();
        const headers = {};

        if (user && user.token) {
            headers.Authorization = "Bearer " + user.token;
        }

        const response = await fetch(API_URL + "/api/reels", { headers: headers });

        if (!response.ok) throw new Error("Could not load reels.");

        const data = await response.json();
        const list = Array.isArray(data.reels) ? data.reels : [];

        const signature = (user && user.token ? "u" : "g") + reelsSignatureOf(list);

        if (!force && signature === realReelsSignature) return;

        realReelsSignature = signature;

        renderRealReels(list);

    } catch (error) {
        console.error("Could not load reels:", error);
    }
}

function requireSignInForReels() {

    if (getUser() && getUser().token) return true;

    showReelToast("Please sign in first");
    return false;
}

async function likeRealReel(reel) {

    if (!requireSignInForReels()) return;

    try {
        const result = await authenticatedRequest(
            "/api/reels/" + reel._data.id + "/like", "POST"
        );

        if (!result.ok) throw new Error(result.data.message || "Could not like.");

        reel._data.liked = result.data.liked;
        reel._data.likes = result.data.likes;
        updateRealReelUI(reel);

        realReelsSignature = "";

    } catch (error) {
        showReelToast(error.message);
    }
}

async function loadRealComments(reel) {

    const list = reel.querySelector(".comment-list");

    try {
        const response = await fetch(
            API_URL + "/api/reels/" + reel._data.id + "/comments"
        );

        const data = await response.json();

        if (!response.ok) throw new Error(data.message || "Could not load comments.");

        list.textContent = "";

        if (!data.comments.length) {
            const empty = document.createElement("li");
            empty.className = "no-comments";
            empty.textContent = "No comments yet. Be the first!";
            list.appendChild(empty);
            return;
        }

        data.comments.forEach(function(comment) {
            const item = document.createElement("li");
            const who = document.createElement("strong");
            who.textContent = comment.username + " ";
            item.append(who, document.createTextNode(comment.text));
            list.appendChild(item);
        });

        list.scrollTop = list.scrollHeight;

    } catch (error) {
        showReelToast(error.message);
    }
}

reelsFeed.addEventListener("click", function(event) {

    const reel = event.target.closest(".real-reel");
    if (!reel) return;

    const control = event.target.closest("[data-ract]");

    if (!control) {

        // Tap on the video: pause or play.
        if (event.target.closest(".real-video")) {

            const video = reel.querySelector("video");

            if (video.paused) {
                playRealReel(video);
            } else {
                video.pause();
            }
        }

        return;
    }

    const action = control.dataset.ract;

    if (action === "like") {

        likeRealReel(reel);

    } else if (action === "comments") {

        if (reel._data.comments_off) {
            showReelToast("Commenting is turned off");
            return;
        }

        const panel = reel.querySelector(".comment-panel");
        panel.hidden = !panel.hidden;

        if (!panel.hidden) loadRealComments(reel);

    } else if (action === "close-comments") {

        reel.querySelector(".comment-panel").hidden = true;

    } else if (action === "follow") {

        followRealCreator(reel._data.creator_id);

    } else if (action === "profile") {

        if (reel._data.is_mine) {
            openPage("Profile");
        } else {
            openRealCreatorProfile(reel._data.creator_id);
        }

    } else if (action === "mute") {

        reelsMuted = !reelsMuted;

        reelsFeed.querySelectorAll(".real-reel").forEach(function(item) {
            item.querySelector("video").muted = reelsMuted;
            updateRealReelUI(item);
        });
    }
});

reelsFeed.addEventListener("dblclick", function(event) {

    const reel = event.target.closest(".real-reel");

    if (!reel || !event.target.closest(".real-video")) return;

    if (!reel._data.liked) likeRealReel(reel);

    const heart = reel.querySelector(".heart-pop");

    heart.classList.remove("show");
    void heart.offsetWidth;
    heart.classList.add("show");
});

reelsFeed.addEventListener("submit", async function(event) {

    const form = event.target.closest(".comment-form");
    if (!form) return;

    const reel = form.closest(".real-reel");
    if (!reel) return;

    event.preventDefault();

    if (!requireSignInForReels()) return;

    const input = form.querySelector("input");
    const text = input.value.trim();

    if (!text) return;

    try {
        const result = await authenticatedRequest(
            "/api/reels/" + reel._data.id + "/comments", "POST", { text: text }
        );

        if (!result.ok) throw new Error(result.data.message || "Could not comment.");

        input.value = "";
        reel._data.comments += 1;
        updateRealReelUI(reel);
        realReelsSignature = "";

        await loadRealComments(reel);

    } catch (error) {
        showReelToast(error.message);
    }
});



// ===================================
// 6. CREATOR PROFILE
// ===================================

let currentCreator = "";

function openCreatorProfile(key) {

    const creator = creators[key];
    if (!creator) return;

    currentCreator = key;

    setCreatorPageDemoMode(true);

    document.querySelector("#creator-profile-avatar").textContent =
        creator.name.charAt(0);

    document.querySelector("#creator-profile-name").textContent = creator.name;
    document.querySelector("#creator-bio").textContent = creator.bio;
    document.querySelector("#creator-posts").textContent = creator.posts.length;
    document.querySelector("#creator-following").textContent = creator.following;

    const grid = document.querySelector("#creator-posts-grid");
    grid.textContent = "";

    creator.posts.forEach(function(postData, index) {

        const post = document.createElement("div");
        post.className = "post";

        const tile = document.createElement("div");
        tile.className = "post-tile";
        tile.textContent = postData.emoji;

        tile.style.background =
            "linear-gradient(" + (150 + index * 25) + "deg, " +
            creator.colors[0] + ", " + creator.colors[1] + ")";

        const caption = document.createElement("p");
        caption.className = "post-caption";
        caption.textContent = postData.title;

        post.append(tile, caption);
        grid.appendChild(post);
    });

    updateCreatorProfileUI();

    showPage("creator-profile-page", creator.handle, "Reels");
}

// ----- Real creator profile (from the database) -----

let realCreator = null;

function setCreatorPageDemoMode(isDemo) {

    if (isDemo) realCreator = null;

    document.querySelector("#creator-follow-btn").hidden = false;

    const stats = document.querySelectorAll("#creator-profile-page .profile-stats > div");

    if (stats[1]) stats[1].hidden = false;
    if (stats[2]) stats[2].hidden = false;
}

function updateRealCreatorUI() {

    if (!realCreator) return;

    document.querySelector("#creator-followers").textContent =
        formatCount(realCreator.followers);

    document.querySelector("#creator-following").textContent =
        formatCount(realCreator.following);

    const button = document.querySelector("#creator-follow-btn");

    button.hidden = !!realCreator.is_me;
    button.textContent = realCreator.is_following ? "Following" : "Follow";
    button.classList.toggle("primary", !realCreator.is_following);
}

async function followRealCreator(creatorId) {

    if (!requireSignInForReels()) return;

    try {

        const result = await authenticatedRequest(
            "/api/users/" + creatorId + "/follow", "POST"
        );

        if (!result.ok) throw new Error(result.data.message || "Could not follow.");

        // Every reel of this creator shows the same button state.
        document.querySelectorAll(".real-reel").forEach(function(item) {

            if (item._data.creator_id === creatorId) {
                item._data.is_following = result.data.following;
                updateRealReelUI(item);
            }
        });

        if (realCreator && realCreator.id === creatorId) {
            realCreator.is_following = result.data.following;
            realCreator.followers = result.data.followers;
            updateRealCreatorUI();
        }

        realReelsSignature = "";

    } catch (error) {
        showReelToast(error.message);
    }
}

async function openRealCreatorProfile(creatorId) {

    if (!creatorId) return;

    const user = getUser();
    const headers = {};

    if (user && user.token) headers.Authorization = "Bearer " + user.token;

    let data;

    try {
        const response = await fetch(
            API_URL + "/api/users/" + creatorId + "/profile",
            { headers: headers }
        );

        data = await response.json();

        if (!response.ok) throw new Error(data.message || "Could not load profile.");

    } catch (error) {
        showReelToast(error.message || "Could not load profile.");
        return;
    }

    const profile = data.profile;
    const videos = data.videos || [];

    currentCreator = "";

    setCreatorPageDemoMode(false);

    const avatar = document.querySelector("#creator-profile-avatar");
    avatar.textContent = "";
    avatar.style.position = "relative";
    avatar.style.overflow = "hidden";

    if (profile.profile_photo) {
        const img = document.createElement("img");
        img.src = profile.profile_photo;
        img.alt = "";
        img.style.cssText =
            "position:absolute;inset:0;width:100%;height:100%;object-fit:cover";
        avatar.appendChild(img);
    } else {
        avatar.textContent =
            String(profile.display_name || profile.username).charAt(0).toUpperCase();
    }

    document.querySelector("#creator-profile-name").textContent =
        profile.display_name || profile.username;

    document.querySelector("#creator-bio").textContent = profile.bio || "";
    document.querySelector("#creator-posts").textContent = videos.length;

    realCreator = {
        id: profile.id,
        followers: profile.followers || 0,
        following: profile.following || 0,
        is_following: !!profile.is_following,
        is_me: !!profile.is_me
    };

    updateRealCreatorUI();

    const grid = document.querySelector("#creator-posts-grid");
    grid.textContent = "";

    if (!videos.length) {
        const empty = document.createElement("p");
        empty.className = "post-caption";
        empty.textContent = "No videos yet.";
        grid.appendChild(empty);
    }

    videos.forEach(function(savedVideo, index) {

        const post = document.createElement("div");
        post.className = "post";

        const tile = document.createElement("div");
        tile.className = "post-tile";
        tile.setAttribute("role", "button");
        tile.tabIndex = 0;

        const video = document.createElement("video");
        video.src = API_URL + savedVideo.video_url + "#t=0.1";
        applyVideoLook(video, savedVideo);
        video.muted = true;
        video.preload = "metadata";
        video.playsInline = true;

        const play = document.createElement("span");
        play.className = "post-tile-play";
        play.textContent = "▶";

        tile.append(video, play);

        if (savedVideo.caption) {
            const caption = document.createElement("div");
            caption.className = "post-tile-caption";
            caption.textContent = savedVideo.caption;
            tile.appendChild(caption);
        }

        function openIt() {
            openVideoViewer(index, videos, "creator", profile);
        }

        tile.addEventListener("click", openIt);
        tile.addEventListener("keydown", function(event) {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                openIt();
            }
        });

        post.appendChild(tile);
        grid.appendChild(post);
    });

    showPage(
        "creator-profile-page",
        "@" + (profile.profile_username || profile.username),
        "Reels"
    );
}

function updateCreatorProfileUI() {

    if (!currentCreator) return;

    const creator = creators[currentCreator];
    const isFollowing = followedCreators[currentCreator] === true;

    document.querySelector("#creator-followers").textContent =
        formatCount(creator.followers + (isFollowing ? 1 : 0));

    const button = document.querySelector("#creator-follow-btn");

    button.textContent = isFollowing ? "Following" : "Follow";
    button.classList.toggle("primary", !isFollowing);
}

document.querySelector("#creator-follow-btn").addEventListener("click", function() {
    if (currentCreator) {
        toggleFollow(currentCreator);
    } else if (realCreator) {
        followRealCreator(realCreator.id);
    }
});

let ownFollowCounts = { followers: 0, following: 0 };

function updateOwnProfileCounts() {

    const demoFollowing = Object.keys(creators).filter(function(key) {
        return followedCreators[key] === true;
    }).length;

    document.querySelector("#own-followers").textContent =
        formatCount(ownFollowCounts.followers);

    document.querySelector("#own-following").textContent =
        formatCount(ownFollowCounts.following + demoFollowing);
}


// ===================================
// 6B. VIDEO LOOK (FILTER + SPEED)
// ===================================

function applyVideoLook(el, item) {

    const filter = (item && item.filter) || "none";
    const speed = Number(item && item.speed) || 1;

    el.style.filter = filter === "none" ? "" : filter;
    el.defaultPlaybackRate = speed;
    el.playbackRate = speed;

    if (!el._lookBound) {
        el._lookBound = true;
        ["loadedmetadata", "play"].forEach(function(name) {
            el.addEventListener(name, function() {
                el.defaultPlaybackRate = speed;
                el.playbackRate = speed;
            });
        });
    }
}


// ===================================
// 6C. CAPTION WRITING (CAPTCHA) + EARNINGS
// ===================================

var captchaTimer = null;
var captchaState = {
    real: false, answer: "", challengeId: null, submitting: false, seconds: 60,
    skipped: 0, wrong: 0, correct: 0
};

const CAPTCHA_RATE = 0.15;

var serverWallet = null;
var serverWithdrawals = [];
var legacyMigrationPrompted = false;

function stopCaptchaTimer() {
    if (captchaTimer) {
        clearInterval(captchaTimer);
        captchaTimer = null;
    }
}

function earningsKey() {
    const user = getUser();
    return user ? "creatorEarn_" + user.username : null;
}

function readEarnings() {
    const key = earningsKey();
    const empty = { skipped: 0, wrong: 0, correct: 0, withdrawn: 0, history: [] };
    if (!key) return empty;
    try {
        const saved = JSON.parse(localStorage.getItem(key) || "{}");
        return {
            skipped: saved.skipped || 0,
            wrong: saved.wrong || 0,
            correct: saved.correct || 0,
            withdrawn: saved.withdrawn || 0,
            history: Array.isArray(saved.history) ? saved.history : []
        };
    } catch (error) {
        return empty;
    }
}

function formatRupees(amount) {
    return "₹" + amount.toFixed(2);
}

function currentBalance() {
    return serverWallet ? Number(serverWallet.balance) || 0 : 0;
}

function syncServerWallet(wallet) {
    if (!wallet) return;

    serverWallet = wallet;
    captchaState.skipped = Number(wallet.skipped) || 0;
    captchaState.wrong = Number(wallet.wrong) || 0;
    captchaState.correct = Number(wallet.correct) || 0;

    if (captchaState.real) renderCaptchaCounters();
    updateEarningsUI();
}

function updateEarningsUI() {
    if (typeof renderTransactions === "function") renderTransactions();
    const text = formatRupees(currentBalance());
    document.querySelectorAll(".balance-card h2").forEach(function(h) {
        h.textContent = text;
    });
}

function randomInt(max) {
    return Math.floor(Math.random() * max);
}

function makeCaptcha() {

    const types = ["numbers", "letters", "mixed"];
    const type = types[randomInt(types.length)];
    const digits = "23456789";
    const lower = "abcdefghjkmnpqrstuvwxyz";
    const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";

    function pick(chars, n) {
        let out = "";
        for (let i = 0; i < n; i++) out += chars[randomInt(chars.length)];
        return out;
    }

    const length = 6 + randomInt(5);

    if (type === "numbers") {
        return { text: pick(digits, length), answer: null, label: "Numbers " + length };
    }
    if (type === "letters") {
        return { text: pick(lower + upper, length), answer: null, label: "Letters " + length };
    }
    return { text: pick(lower + upper + digits, length), answer: null, label: "Letters and numbers " + length };
}

function drawCaptcha(text) {

    const canvas = document.getElementById("captcha-canvas");
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;

    ctx.fillStyle = "#f2f2f2";
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 7; i++) {
        ctx.strokeStyle = "hsl(" + randomInt(360) + ",40%,60%)";
        ctx.lineWidth = 1 + Math.random() * 2;
        ctx.beginPath();
        ctx.moveTo(Math.random() * w, Math.random() * h);
        ctx.bezierCurveTo(Math.random() * w, Math.random() * h, Math.random() * w, Math.random() * h, Math.random() * w, Math.random() * h);
        ctx.stroke();
    }

    const chars = text.split("");
    const size = Math.min(80, Math.floor((w - 40) / Math.max(chars.length, 1) * 1.25));
    const step = (w - 40) / chars.length;

    ctx.textBaseline = "middle";
    ctx.textAlign = "center";

    chars.forEach(function(ch, i) {
        ctx.save();
        ctx.translate(20 + step * i + step / 2, h / 2 + (Math.random() - 0.5) * 30);
        ctx.rotate((Math.random() - 0.5) * 0.6);
        ctx.font = "italic bold " + size + "px Georgia, serif";
        ctx.fillStyle = "hsl(" + randomInt(360) + ",55%,30%)";
        ctx.fillText(ch, 0, 0);
        ctx.restore();
    });

    for (let i = 0; i < 70; i++) {
        ctx.fillStyle = "rgba(0,0,0,0.25)";
        ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
}

function renderCaptchaCounters() {
    document.getElementById("count-skipped").textContent = captchaState.skipped;
    document.getElementById("count-wrong").textContent = captchaState.wrong;
    document.getElementById("count-correct").textContent = captchaState.correct;
    document.getElementById("captcha-earning").textContent =
        "Total earning - ₹ " + (captchaState.correct * CAPTCHA_RATE).toFixed(2);
}

function setCaptchaTimerText() {
    document.getElementById("captcha-timer").textContent = captchaState.seconds + " s";
}

function drawServerCaptcha(challenge) {
    const canvas = document.getElementById("captcha-canvas");
    const context = canvas.getContext("2d");
    const image = new Image();
    const status = document.getElementById("captcha-status");

    captchaState.challengeId = challenge.id;
    captchaState.seconds = Number(challenge.seconds) || 60;
    document.getElementById("captcha-kind").textContent = challenge.label;
    document.getElementById("captcha-input").value = "";
    setCaptchaTimerText();

    image.onload = function() {
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
    };
    image.onerror = function() {
        status.textContent = "Could not display the challenge. Please reload it.";
    };
    image.src = challenge.image;

    if (document.getElementById("captcha-page").classList.contains("active")) {
        document.getElementById("captcha-input").focus();
    }

    stopCaptchaTimer();
    captchaTimer = setInterval(function() {
        if (!planStillActive()) {
            stopCaptchaTimer();
            openPlans();
            return;
        }

        captchaState.seconds--;
        setCaptchaTimerText();

        if (captchaState.seconds <= 0) {
            submitServerCaptcha(null);
        }
    }, 1000);
}

async function requestServerCaptcha() {
    const status = document.getElementById("captcha-status");
    status.textContent = "";
    captchaState.challengeId = null;

    try {
        const result = await authenticatedRequest("/api/captcha/new", "POST");

        if (!result.ok) {
            if (result.data.plan_expired) {
                openPlans();
                return;
            }
            throw new Error(result.data.message || "Could not create a challenge.");
        }

        syncServerWallet(result.data.wallet);
        drawServerCaptcha(result.data.captcha);
    } catch (error) {
        status.textContent = error.message || CONNECT_ERROR;
    }
}

function nextCaptcha() {
    if (captchaState.real) {
        requestServerCaptcha();
        return;
    }

    const c = makeCaptcha();
    captchaState.answer = c.answer !== null ? c.answer : c.text;
    document.getElementById("captcha-kind").textContent = c.label;
    drawCaptcha(c.text);

    const input = document.getElementById("captcha-input");
    input.value = "";
    if (document.getElementById("captcha-page").classList.contains("active")) input.focus();

    captchaState.seconds = 60;
    setCaptchaTimerText();
    stopCaptchaTimer();
}

function flashCaptcha(cls) {
    const card = document.querySelector(".captcha-card");
    card.classList.add(cls);
    setTimeout(function() { card.classList.remove(cls); }, 400);
}

function setCaptchaMode(real) {

    captchaState.real = real;
    stopCaptchaTimer();

    document.getElementById("captcha-badge").hidden = real;
    document.getElementById("captcha-start-box").hidden = real;
    document.getElementById("captcha-timer").hidden = !real;
    document.querySelector(".captcha-counters").hidden = !real;
    document.getElementById("captcha-earning").hidden = !real;
    if (!real) document.getElementById("captcha-plan").hidden = true;

    if (real) {
        renderCaptchaCounters();
        requestServerCaptcha();
    } else {
        nextCaptcha();
    }
}

async function submitServerCaptcha(answer) {
    if (!captchaState.real || !captchaState.challengeId || captchaState.submitting) return;

    if (!planStillActive()) {
        stopCaptchaTimer();
        openPlans();
        return;
    }

    captchaState.submitting = true;
    stopCaptchaTimer();
    document.getElementById("captcha-submit").disabled = true;
    document.getElementById("captcha-skip").disabled = true;

    try {
        const result = await authenticatedRequest(
            "/api/captcha/answer",
            "POST",
            { id: captchaState.challengeId, answer: answer }
        );

        if (!result.ok) {
            if (result.data.plan_expired) {
                openPlans();
                return;
            }
            throw new Error(result.data.message || "Could not check the answer.");
        }

        const status = document.getElementById("captcha-status");
        status.textContent = "";

        if (result.data.result === "correct") flashCaptcha("flash-ok");
        if (result.data.result === "wrong") flashCaptcha("flash-bad");

        syncServerWallet(result.data.wallet);
        drawServerCaptcha(result.data.captcha);
    } catch (error) {
        captchaState.challengeId = null;
        document.getElementById("captcha-status").textContent =
            error.message || CONNECT_ERROR;
    } finally {
        captchaState.submitting = false;
        document.getElementById("captcha-submit").disabled = false;
        document.getElementById("captcha-skip").disabled = false;
    }
}

function openCaptchaDemo() {
    showPage("captcha-page", "Caption Writing", "Earn");
    setCaptchaMode(false);
}

document.getElementById("captcha-back").addEventListener("click", function() {
    openPage("Earn");
});

document.getElementById("captcha-start").addEventListener("click", function() {

    const user = getUser();

    if (!user || !user.token) {
        alert("Please sign in to start earning.");
        openPage("Profile");
        return;
    }

    checkPlanThenStart();
});

async function checkPlanThenStart() {

    try {
        const result = await authenticatedRequest("/api/my-plan", "GET");

        if (result.ok && result.data.active) {
            beginEarning(result.data);
        } else {
            openPlans();
        }

    } catch (error) {
        alert(CONNECT_ERROR);
    }
}

document.getElementById("captcha-skip").addEventListener("click", function() {
    if (captchaState.real) submitServerCaptcha(null);
    else nextCaptcha();
});

document.getElementById("captcha-submit").addEventListener("click", function() {

    const input = document.getElementById("captcha-input");
    const typed = input.value.trim();

    if (!typed) return;

    if (captchaState.real) {
        submitServerCaptcha(typed);
    } else {
        const ok = typed === captchaState.answer;
        flashCaptcha(ok ? "flash-ok" : "flash-bad");
        nextCaptcha();
    }
});

document.getElementById("captcha-input").addEventListener("keydown", function(event) {
    if (event.key === "Enter") document.getElementById("captcha-submit").click();
});


// ===================================
// QR CODE ENCODER (byte mode, error correction M, versions 1-9)
// ===================================

var QR = (function() {

    // [total codewords, ec codewords per block, blocks in group 1, data per block in group 1, blocks in group 2, data per block in group 2]
    var TABLE = [
        null,
        [26, 10, 1, 16, 0, 0],
        [44, 16, 1, 28, 0, 0],
        [70, 26, 1, 44, 0, 0],
        [100, 18, 2, 32, 0, 0],
        [134, 24, 2, 43, 0, 0],
        [172, 16, 4, 27, 0, 0],
        [196, 18, 4, 31, 0, 0],
        [242, 22, 2, 38, 2, 39],
        [292, 22, 3, 36, 2, 37],
        [346, 26, 4, 43, 1, 44]
    ];

    var ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
        [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

    var EXP = [], LOG = [];

    (function() {
        var x = 1;
        for (var i = 0; i < 255; i++) {
            EXP[i] = x;
            LOG[x] = i;
            x <<= 1;
            if (x & 256) x ^= 0x11d;
        }
        for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
    })();

    function gfMul(a, b) {
        return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]];
    }

    function rsGenerator(degree) {
        var poly = [1];
        for (var i = 0; i < degree; i++) {
            var next = new Array(poly.length + 1).fill(0);
            for (var j = 0; j < poly.length; j++) {
                next[j] ^= poly[j];
                next[j + 1] ^= gfMul(poly[j], EXP[i]);
            }
            poly = next;
        }
        return poly;
    }

    function rsRemainder(data, degree) {
        var gen = rsGenerator(degree);
        var result = new Array(degree).fill(0);
        data.forEach(function(byte) {
            var factor = byte ^ result.shift();
            result.push(0);
            for (var i = 0; i < degree; i++) {
                result[i] ^= gfMul(gen[i + 1], factor);
            }
        });
        return result;
    }

    function utf8Bytes(text) {
        return Array.from(new TextEncoder().encode(text));
    }

    function bchFormat(data) {
        var rem = data;
        for (var i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
        return ((data << 10) | rem) ^ 0x5412;
    }

    function bchVersion(version) {
        var rem = version;
        for (var i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
        return (version << 12) | rem;
    }

    function buildCodewords(bytes, version) {

        var info = TABLE[version];
        var dataTotal = info[2] * info[3] + info[4] * info[5];
        var bits = [];

        function push(value, length) {
            for (var i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
        }

        push(4, 4);
        push(bytes.length, 8);
        bytes.forEach(function(b) { push(b, 8); });

        var capacity = dataTotal * 8;
        push(0, Math.min(4, capacity - bits.length));
        while (bits.length % 8) bits.push(0);

        var codewords = [];
        for (var i = 0; i < bits.length; i += 8) {
            var value = 0;
            for (var k = 0; k < 8; k++) value = (value << 1) | bits[i + k];
            codewords.push(value);
        }

        var pad = [0xec, 0x11], p = 0;
        while (codewords.length < dataTotal) codewords.push(pad[p++ % 2]);

        var blocks = [], index = 0;

        for (var g = 0; g < 2; g++) {
            var count = info[2 + g * 2], size = info[3 + g * 2];
            for (var b = 0; b < count; b++) {
                var chunk = codewords.slice(index, index + size);
                index += size;
                blocks.push({ data: chunk, ec: rsRemainder(chunk, info[1]) });
            }
        }

        var out = [];
        var maxData = Math.max(info[3], info[5]);

        for (var d = 0; d < maxData; d++) {
            blocks.forEach(function(block) {
                if (d < block.data.length) out.push(block.data[d]);
            });
        }
        for (var e = 0; e < info[1]; e++) {
            blocks.forEach(function(block) { out.push(block.ec[e]); });
        }

        return out;
    }

    function makeMatrix(version, codewords, mask) {

        var size = version * 4 + 17;
        var modules = [], reserved = [];

        for (var y = 0; y < size; y++) {
            modules.push(new Array(size).fill(false));
            reserved.push(new Array(size).fill(false));
        }

        function set(x, y, dark) {
            if (x < 0 || y < 0 || x >= size || y >= size) return;
            modules[y][x] = dark;
            reserved[y][x] = true;
        }

        function finder(cx, cy) {
            for (var dy = -4; dy <= 4; dy++) {
                for (var dx = -4; dx <= 4; dx++) {
                    var dist = Math.max(Math.abs(dx), Math.abs(dy));
                    set(cx + dx, cy + dy, dist !== 4 && dist !== 2);
                }
            }
        }

        finder(3, 3);
        finder(size - 4, 3);
        finder(3, size - 4);

        for (var i = 8; i < size - 8; i++) {
            set(i, 6, i % 2 === 0);
            set(6, i, i % 2 === 0);
        }

        var pos = ALIGN[version];
        pos.forEach(function(ay) {
            pos.forEach(function(ax) {
                var onFinder =
                    (ax === 6 && ay === 6) ||
                    (ax === 6 && ay === pos[pos.length - 1]) ||
                    (ay === 6 && ax === pos[pos.length - 1]);
                if (onFinder) return;
                for (var dy = -2; dy <= 2; dy++) {
                    for (var dx = -2; dx <= 2; dx++) {
                        var dist = Math.max(Math.abs(dx), Math.abs(dy));
                        set(ax + dx, ay + dy, dist !== 1);
                    }
                }
            });
        });

        // reserve format areas
        for (var f = 0; f < 9; f++) {
            reserved[8][f] = true;
            reserved[f][8] = true;
        }
        for (var r = 0; r < 8; r++) {
            reserved[8][size - 1 - r] = true;
            reserved[size - 1 - r][8] = true;
        }

        if (version >= 7) {
            for (var v = 0; v < 18; v++) {
                reserved[Math.floor(v / 3)][size - 11 + (v % 3)] = true;
                reserved[size - 11 + (v % 3)][Math.floor(v / 3)] = true;
            }
        }

        // data placement
        var bitIndex = 0, total = codewords.length * 8;
        var up = true;

        for (var x = size - 1; x > 0; x -= 2) {
            if (x === 6) x--;
            for (var step = 0; step < size; step++) {
                var yy = up ? size - 1 - step : step;
                for (var c = 0; c < 2; c++) {
                    var xx = x - c;
                    if (reserved[yy][xx]) continue;
                    var dark = false;
                    if (bitIndex < total) {
                        dark = ((codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1) === 1;
                        bitIndex++;
                    }
                    var inv = false;
                    switch (mask) {
                        case 0: inv = (xx + yy) % 2 === 0; break;
                        case 1: inv = yy % 2 === 0; break;
                        case 2: inv = xx % 3 === 0; break;
                        case 3: inv = (xx + yy) % 3 === 0; break;
                        case 4: inv = (Math.floor(yy / 2) + Math.floor(xx / 3)) % 2 === 0; break;
                        case 5: inv = (xx * yy) % 2 + (xx * yy) % 3 === 0; break;
                        case 6: inv = ((xx * yy) % 2 + (xx * yy) % 3) % 2 === 0; break;
                        default: inv = ((xx + yy) % 2 + (xx * yy) % 3) % 2 === 0;
                    }
                    modules[yy][xx] = dark !== inv;
                }
            }
            up = !up;
        }

        // format info (level M = 00)
        var format = bchFormat((0 << 3) | mask);
        function fbit(i) { return ((format >>> i) & 1) === 1; }

        for (var a = 0; a <= 5; a++) modules[a][8] = fbit(a);
        modules[7][8] = fbit(6);
        modules[8][8] = fbit(7);
        modules[8][7] = fbit(8);
        for (var b2 = 9; b2 < 15; b2++) modules[8][14 - b2] = fbit(b2);

        for (var c2 = 0; c2 < 8; c2++) modules[8][size - 1 - c2] = fbit(c2);
        for (var d2 = 8; d2 < 15; d2++) modules[size - 15 + d2][8] = fbit(d2);
        modules[size - 8][8] = true;

        if (version >= 7) {
            var vbits = bchVersion(version);
            for (var k = 0; k < 18; k++) {
                var bit = ((vbits >>> k) & 1) === 1;
                modules[Math.floor(k / 3)][size - 11 + (k % 3)] = bit;
                modules[size - 11 + (k % 3)][Math.floor(k / 3)] = bit;
            }
        }

        return modules;
    }

    function penalty(m) {

        var size = m.length, score = 0, y, x, run, i;

        for (y = 0; y < size; y++) {
            for (var dir = 0; dir < 2; dir++) {
                run = 1;
                for (x = 1; x < size; x++) {
                    var cur = dir ? m[x][y] : m[y][x];
                    var prev = dir ? m[x - 1][y] : m[y][x - 1];
                    if (cur === prev) {
                        run++;
                        if (run === 5) score += 3;
                        else if (run > 5) score++;
                    } else {
                        run = 1;
                    }
                }
            }
        }

        for (y = 0; y < size - 1; y++) {
            for (x = 0; x < size - 1; x++) {
                if (m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) score += 3;
            }
        }

        var pattern = [true, false, true, true, true, false, true, false, false, false, false];
        var reverse = pattern.slice().reverse();

        function matches(get, start, pat) {
            for (var k = 0; k < 11; k++) {
                if (get(start + k) !== pat[k]) return false;
            }
            return true;
        }

        for (y = 0; y < size; y++) {
            for (x = 0; x <= size - 11; x++) {
                var row = function(k) { return m[y][k]; };
                var col = function(k) { return m[k][y]; };
                if (matches(row, x, pattern) || matches(row, x, reverse)) score += 40;
                if (matches(col, x, pattern) || matches(col, x, reverse)) score += 40;
            }
        }

        var dark = 0;
        for (y = 0; y < size; y++) for (x = 0; x < size; x++) if (m[y][x]) dark++;
        var percent = dark * 100 / (size * size);
        score += Math.floor(Math.abs(percent - 50) / 5) * 10;

        return score;
    }

    function encode(text) {

        var bytes = utf8Bytes(text);
        var version = 0;

        for (var v = 1; v <= 9; v++) {
            var info = TABLE[v];
            if (bytes.length <= info[2] * info[3] + info[4] * info[5] - 2) {
                version = v;
                break;
            }
        }

        if (!version) throw new Error("Text too long for the QR code");

        var codewords = buildCodewords(bytes, version);
        var best = null, bestScore = Infinity;

        for (var mask = 0; mask < 8; mask++) {
            var matrix = makeMatrix(version, codewords, mask);
            var score = penalty(matrix);
            if (score < bestScore) {
                bestScore = score;
                best = matrix;
            }
        }

        return best;
    }

    function draw(canvas, text, pixels) {

        var matrix = encode(text);
        var quiet = 4;
        var count = matrix.length + quiet * 2;
        var scale = Math.max(1, Math.floor(pixels / count));
        var ctx = canvas.getContext("2d");

        canvas.width = canvas.height = count * scale;

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#000000";

        matrix.forEach(function(row, y) {
            row.forEach(function(dark, x) {
                if (dark) ctx.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale);
            });
        });
    }

    return { encode: encode, draw: draw };
})();


// ===================================
// 6D. PLANS AND UPI PAYMENT
// ===================================

var planExpiresAt = 0;
var planOffset = 0;
var pendingOrder = null;
var payTimer = null;

function stopPayTimer() {
    if (payTimer) {
        clearInterval(payTimer);
        payTimer = null;
    }
}

function payExpired() {

    stopPayTimer();
    pendingOrder = null;

    document.getElementById("plan-pay").hidden = true;
    document.getElementById("plans-list").hidden = false;
    plansMessage("QR code expired. Please select the plan again.");
}

function startPayTimer(order) {

    stopPayTimer();

    const endsAt = order.expires_at * 1000;
    const offset = order.server_time * 1000 - Date.now();
    const box = document.getElementById("pay-countdown");

    function tick() {

        const left = Math.max(0, Math.ceil((endsAt - (Date.now() + offset)) / 1000));
        const minutes = String(Math.floor(left / 60)).padStart(2, "0");
        const seconds = String(left % 60).padStart(2, "0");

        box.textContent = "Expires in " + minutes + ":" + seconds;
        box.classList.toggle("low", left <= 60);

        if (left <= 0) payExpired();
    }

    tick();
    payTimer = setInterval(tick, 1000);
}

function planStillActive() {

    if (Date.now() + planOffset < planExpiresAt) return true;

    stopCaptchaTimer();
    planExpiresAt = 0;
    alert("Your plan has ended. Please choose a plan to continue.");
    openPlans();
    return false;
}

function showPlanLine(plan) {

    const line = document.getElementById("captcha-plan");
    const end = new Date(planExpiresAt);

    line.textContent = plan.name + " plan · ends " +
        end.toLocaleDateString() + " " +
        end.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    line.hidden = false;
}

function beginEarning(data) {

    planExpiresAt = data.expires_at * 1000;
    planOffset = data.server_time * 1000 - Date.now();

    showPage("captcha-page", "Caption Writing", "Earn");
    setCaptchaMode(true);
    showPlanLine(data.plan);
}

function plansMessage(text, good) {

    const box = document.getElementById("plans-message");
    box.textContent = text || "";
    box.classList.toggle("ok", !!good);
}

function renderPlans(plans) {

    const list = document.getElementById("plans-list");
    list.textContent = "";

    plans.forEach(function(plan) {

        const card = document.createElement("div");
        card.className = "plan-card";

        const ribbon = document.createElement("div");
        ribbon.className = "plan-ribbon";
        ribbon.textContent = plan.original ? "FIRST TIME OFFER" : "BEST VALUE";

        const title = document.createElement("h3");
        title.textContent = plan.name;

        const price = document.createElement("div");
        price.className = "plan-price";

        if (plan.original) {
            const old = document.createElement("s");
            old.textContent = "Rs. " + plan.original;
            price.appendChild(old);
        }

        price.appendChild(document.createTextNode("Rs. " + plan.price));

        const sub = document.createElement("div");
        sub.className = "plan-sub";
        sub.textContent = plan.original
            ? "Save Rs. " + (plan.original - plan.price) + " on your first plan"
            : "";
        sub.hidden = !plan.original;

        const features = document.createElement("ul");
        features.className = "plan-features";

        [
            "Valid for " + plan.days + " days",
            "Unlimited earning",
            "Unlimited captcha work 24 Hr.",
            "1 correct caption = ₹0.15",
            "Customer support"
        ].forEach(function(text) {
            const li = document.createElement("li");
            li.textContent = text;
            features.appendChild(li);
        });

        const button = document.createElement("button");
        button.type = "button";
        button.className = "plan-select";
        button.textContent = "SELECT PLAN";
        button.addEventListener("click", function() {
            selectPlan(plan, button);
        });

        card.append(ribbon, title, price, sub, features, button);
        list.appendChild(card);
    });
}

async function openPlans() {

    showPage("plans-page", "Choose a Plan", "Earn");

    stopPayTimer();
    pendingOrder = null;
    document.getElementById("plan-pay").hidden = true;
    document.getElementById("plans-list").hidden = false;
    plansMessage("");

    try {
        const result = await authenticatedRequest("/api/plans", "GET");

        if (!result.ok) {
            plansMessage(result.data.message || "Could not load the plans.");
            return;
        }

        renderPlans(result.data.plans);

    } catch (error) {
        plansMessage(CONNECT_ERROR);
    }
}

async function selectPlan(plan, button) {

    button.disabled = true;
    plansMessage("");

    try {
        const result = await authenticatedRequest("/api/plans/order", "POST", { plan: plan.key });

        if (!result.ok) {
            plansMessage(result.data.message || "Could not start the payment.");
            return;
        }

        pendingOrder = result.data;

        document.getElementById("pay-title").textContent = plan.name + " plan";
        document.getElementById("pay-amount").textContent = "₹" + result.data.amount;
        document.getElementById("pay-open").href = result.data.upi_link;
        document.getElementById("pay-utr").value = "";

        QR.draw(document.getElementById("pay-qr"), result.data.upi_link, 280);

        document.getElementById("plans-list").hidden = true;
        document.getElementById("plan-pay").hidden = false;
        startPayTimer(result.data);

    } catch (error) {
        plansMessage(CONNECT_ERROR);
    } finally {
        button.disabled = false;
    }
}

document.getElementById("plans-back").addEventListener("click", function() {
    openCaptchaDemo();
});

document.getElementById("pay-cancel").addEventListener("click", function() {
    openPlans();
});

document.getElementById("pay-confirm").addEventListener("click", async function() {

    const button = this;
    const utr = document.getElementById("pay-utr").value.trim();

    if (!pendingOrder) return;

    if (!/^\d{12}$/.test(utr)) {
        plansMessage("Enter the 12-digit UTR / transaction ID from your payment app.");
        return;
    }

    button.disabled = true;

    try {
        const result = await authenticatedRequest(
            "/api/plans/order/" + pendingOrder.order_id + "/confirm",
            "POST",
            { utr: utr }
        );

        if (!result.ok) {

            if (result.data.expired) {
                payExpired();
                return;
            }

            plansMessage(result.data.message || "Could not activate the plan.");
            return;
        }

        stopPayTimer();
        pendingOrder = null;
        beginEarning(result.data);

    } catch (error) {
        plansMessage(CONNECT_ERROR);
    } finally {
        button.disabled = false;
    }
});


// ===================================
// 7. START APP
// ===================================

openPage("Home");
updateFollowUI();


// ===================================
// 8. VIDEO SELECTION AND PREVIEW
// ===================================

const videoInput = document.querySelector("#video-file");
const videoPreview = document.querySelector("#video-preview");
const previewMessage = document.querySelector("#preview-message");
const fileMessage = document.querySelector("#file-message");

let selectedVideoURL = null;
let selectedVideoFile = null;

videoInput.addEventListener("change", function() {

    const file = videoInput.files[0];

    if (!file) return;

    if (!file.type.startsWith("video/")) {
        alert("Please select a valid video.");
        videoInput.value = "";
        return;
    }

    if (selectedVideoURL) {
        URL.revokeObjectURL(selectedVideoURL);
    }

    selectedVideoURL = URL.createObjectURL(file);
    selectedVideoFile = file;

    videoPreview.src = selectedVideoURL;
    videoPreview.style.display = "block";

    previewMessage.style.display = "none";

    fileMessage.textContent = "Selected: " + file.name;

    applyFilter("none");
    speedSelect.value = "1";
    setSpeed(videoPreview);
    captionInput.value = "";

    videoInput.value = "";

    openPage("Edit");
});

document.querySelector("#continue-upload").addEventListener("click", function() {

    if (!selectedVideoURL || !selectedVideoFile) {
        alert("Please select a video first.");
        openPage("Create");
        return;
    }

    uploadPreview.src = selectedVideoURL;
    uploadPreview.style.filter = currentFilter === "none" ? "" : currentFilter;
    uploadPreview.defaultPlaybackRate = Number(speedSelect.value);
    uploadPreview.playbackRate = Number(speedSelect.value);
    document.querySelector("#upload-caption").textContent =
        captionInput.value.trim() || "No caption";

    openPage("Uploading");
});

document.querySelector("#back-to-edit").addEventListener("click", function() {
    uploadPreview.pause();
    openPage("Edit");
});

document.querySelector("#back-to-create").addEventListener("click", function() {
    videoPreview.pause();
    openPage("Create");
});


// ===================================
// 9. FILTERS AND SPEED
// ===================================

const speedSelect = document.querySelector("#video-speed");
const captionInput = document.querySelector("#video-caption");
const uploadPreview = document.querySelector("#upload-preview");

let currentFilter = "none";

function applyFilter(filter) {

    currentFilter = filter;
    videoPreview.style.filter = filter;

    document.querySelectorAll(".filter-btn").forEach(function(button) {
        button.classList.toggle("selected", button.dataset.filter === filter);
    });
}

function setSpeed(video) {
    video.defaultPlaybackRate = Number(speedSelect.value);
    video.playbackRate = Number(speedSelect.value);
}

speedSelect.addEventListener("change", function() {
    setSpeed(videoPreview);
});

document.querySelectorAll(".filter-btn").forEach(function(button) {
    button.addEventListener("click", function() {
        applyFilter(button.dataset.filter);
    });
});

applyFilter("none");



// REAL VIDEO UPLOAD TO FLASK + MYSQL

document.querySelector("#publish-video").addEventListener("click", async function() {

    const publishButton = this;
    const videoInput = document.querySelector("#video-file");

    // Check selected video
    if (!selectedVideoURL || !selectedVideoFile) {
        alert("Please select a video first.");
        openPage("Create");
        return;
    }

    // Get original video file
    const videoFile = selectedVideoFile;

    // Check login
    const user = getUser();

    if (!user || !user.token) {
        alert("Please sign in before uploading a video.");
        openPage("Profile");
        return;
    }

    // Prepare video and caption
    const formData = new FormData();

    formData.append("video", videoFile);
    formData.append(
        "caption",
        captionInput.value.trim()
    );
    formData.append("filter", currentFilter);
    formData.append("speed", speedSelect.value);

    try {

        publishButton.disabled = true;
        publishButton.textContent = "Uploading... Please wait";

        // Send video to Flask backend
        const response = await fetch(
            `${API_URL}/api/upload-video`,
            {
                method: "POST",

                headers: {
                    "Authorization": `Bearer ${user.token}`
                },

                body: formData
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Video upload failed.");
        }

        const videosLoaded = await loadMyVideos(user);

        // Reset upload form
        selectedVideoURL = null;
        selectedVideoFile = null;

        videoPreview.removeAttribute("src");
        videoPreview.load();

        uploadPreview.removeAttribute("src");
        uploadPreview.style.filter = "";
        uploadPreview.load();
        applyFilter("none");
        speedSelect.value = "1";

        videoInput.value = "";

        previewMessage.style.display = "block";
        fileMessage.textContent = "No video selected yet.";

        captionInput.value = "";

        alert(videosLoaded
            ? "Video uploaded successfully!"
            : "Video uploaded, but your profile could not refresh. Try reloading.");

        openPage("Profile");

    } catch (error) {

        console.error("Video upload error:", error);

        alert(error.message || "Something went wrong while uploading.");

    } finally {

        publishButton.disabled = false;
        publishButton.textContent = "Publish Video";

    }

});

// ===================================
// 11. CAPTION WRITING AND TASKS
// ===================================

function addListItem(list, text) {

    const item = document.createElement("li");
    item.textContent = text;
    list.appendChild(item);
}

function showPanel(panelId) {

    document.querySelectorAll(".panel").forEach(function(panel) {
        panel.hidden = panel.id !== panelId;
    });

    document.getElementById(panelId).scrollIntoView({ block: "nearest" });
}

document.querySelectorAll("#home-page button[data-page='Earn']").forEach(function(button) {
    button.addEventListener("click", function() {
        showPanel("tasks-panel");
    });
});


// ===================================
// 12. API AND ACCOUNT HELPERS
// ===================================

const isLocalDevServer =
    ["localhost", "127.0.0.1"].includes(window.location.hostname) &&
    window.location.port !== "5000";
const API_URL = isLocalDevServer
    ? window.location.protocol + "//" + window.location.hostname + ":5000"
    : window.location.origin;

const CONNECT_ERROR =
    "Cannot connect to CreatorEarn backend. Start it with: python backend/app.py";

const authSection = document.querySelector("#auth-section");
const profileView = document.querySelector("#profile-view");
const authTitle = document.querySelector("#auth-title");
const registerMessage = document.querySelector("#register-message");
const accountMessage = document.querySelector("#account-message");

const registerForm = document.querySelector("#register-form");
const registerButton = document.querySelector("#register-btn");
const authSwitch = document.querySelector("#auth-switch");
const forgotLink = document.querySelector("#forgot-link");
const usernameInput = document.querySelector("#username");
const emailInput = document.querySelector("#email");
const phoneInput = document.querySelector("#phone");
const passwordInput = document.querySelector("#password");

const forgotForm = document.querySelector("#forgot-form");
const forgotContact = document.querySelector("#forgot-contact");
const forgotOtp = document.querySelector("#forgot-otp");
const forgotNew = document.querySelector("#forgot-new");
const forgotConfirm = document.querySelector("#forgot-confirm");
const forgotResend = document.querySelector("#forgot-resend");
const forgotBack = document.querySelector("#forgot-back");
const forgotButton = document.querySelector("#forgot-btn");

let messageTimer;
let signInMode = false;
let forgotStep = 0;
let resetToken = "";

function getUser() {

    try {
        return JSON.parse(localStorage.getItem("creatorUser") || "null");
    } catch (error) {
        return null;
    }
}

function saveUser(user) {
    localStorage.setItem("creatorUser", JSON.stringify(user));
}

async function postJSON(path, body) {

    const response = await fetch(API_URL + path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    });

    let data = {};

    try {
        data = await response.json();
    } catch (error) {
        data = {};
    }

    return { ok: response.ok, data: data };
}

// Authenticated requests use the token returned by Flask.
async function authenticatedRequest(path, method, body) {

    const user = getUser();

    const publicRead = method === "GET" && /^\/api\/reels\/\d+\/comments$/.test(path);

    if ((!user || !user.token) && !publicRead) {
        throw new Error("Please sign in again.");
    }

    const options = {
        method: method,
        headers: {
            "Content-Type": "application/json",
            "Authorization": "Bearer " + (user ? user.token : "")
        }
    };

    if (body !== undefined) {
        options.body = JSON.stringify(body);
    }

    const response = await fetch(API_URL + path, options);

    let data = {};

    try {
        data = await response.json();
    } catch (error) {
        data = {};
    }

    return { ok: response.ok, data: data };
}

let myVideos = [];
let showHiddenVideos = false;

function renderMyVideos(videos) {

    const container = document.querySelector("#my-videos");
    const emptyMessage = document.querySelector("#no-videos");

    myVideos = videos || [];
    container.textContent = "";

    myVideos.forEach(function(savedVideo, index) {

        if (savedVideo.hidden_from_grid && !showHiddenVideos) return;

        const post = document.createElement("div");
        post.className = "post" + (savedVideo.hidden_from_grid ? " is-hidden" : "");

        const tile = document.createElement("div");
        tile.className = "post-tile";
        tile.setAttribute("role", "button");
        tile.tabIndex = 0;

        const video = document.createElement("video");
        video.src = API_URL + savedVideo.video_url + "#t=0.1";
        applyVideoLook(video, savedVideo);
        video.muted = true;
        video.preload = "metadata";
        video.playsInline = true;

        const play = document.createElement("span");
        play.className = "post-tile-play";
        play.textContent = "▶";

        tile.append(video, play);

        if (savedVideo.caption) {
            const caption = document.createElement("div");
            caption.className = "post-tile-caption";
            caption.textContent = savedVideo.caption;
            tile.appendChild(caption);
        }

        tile.addEventListener("click", function() { openVideoViewer(index); });
        tile.addEventListener("keydown", function(event) {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                openVideoViewer(index);
            }
        });

        post.appendChild(tile);
        container.appendChild(post);
    });

    const hiddenCount = myVideos.filter(function(item) { return item.hidden_from_grid; }).length;
    const visibleCount = myVideos.length - hiddenCount;

    document.querySelector("#video-count").textContent = myVideos.length;
    emptyMessage.textContent = "No videos published yet.";
    emptyMessage.hidden = myVideos.length > 0;

    const hiddenToggle = document.querySelector("#toggle-hidden");
    hiddenToggle.hidden = hiddenCount === 0;
    hiddenToggle.textContent = showHiddenVideos
        ? "Hide removed videos"
        : "Removed from grid (" + hiddenCount + ")";

    if (hiddenCount === 0) showHiddenVideos = false;
}

document.querySelector("#toggle-hidden").addEventListener("click", function() {
    showHiddenVideos = !showHiddenVideos;
    renderMyVideos(myVideos);
});

async function loadMyVideos(user) {

    if (!user || !user.token) return false;

    try {
        const result = await authenticatedRequest("/api/my-videos", "GET");

        if (!result.ok) {
            if (result.data.detail) {
                console.error("Server error while loading videos:", result.data.detail);
            }

            throw new Error(result.data.message || "Could not load your videos.");
        }

        if (!Array.isArray(result.data.videos)) {
            throw new Error("The server returned an invalid video list.");
        }

        const currentUser = getUser();

        if (!currentUser || currentUser.token !== user.token) return false;

        renderMyVideos(result.data.videos);
        return true;

    } catch (error) {
        console.error("Could not load videos:", error);

        const currentUser = getUser();

        if (currentUser && currentUser.token === user.token) {
            document.querySelector("#my-videos").textContent = "";
            document.querySelector("#video-count").textContent = "0";
            document.querySelector("#no-videos").textContent =
                "Could not load videos. Please try again.";
            document.querySelector("#no-videos").hidden = false;
        }

        return false;
    }
}

function setAuthMode(signIn) {

    signInMode = signIn;

    authTitle.textContent = signIn ? "Sign In" : "Create Account";
    registerButton.textContent = signIn ? "Sign In" : "Create Account";

    authSwitch.textContent = signIn
        ? "New here? Create account"
        : "Already have an account? Sign in";

    forgotLink.hidden = !signIn;

    emailInput.hidden = signIn;
    emailInput.required = !signIn;

    phoneInput.hidden = signIn;

    usernameInput.placeholder = signIn ? "Username or email" : "Username";
    usernameInput.maxLength = signIn ? 254 : 30;

    passwordInput.placeholder = signIn
        ? "Password"
        : "Password (minimum 8 characters)";

    passwordInput.minLength = signIn ? 0 : 8;

    registerMessage.textContent = "";
}

authSwitch.addEventListener("click", function() {
    setAuthMode(!signInMode);
});


// ===================================
// 13. PROFILE SETTINGS AND MYSQL SYNC
// ===================================

const profileForm = document.querySelector("#profile-form");
const nameInput = document.querySelector("#name-input");
const bioInput = document.querySelector("#bio-input");
const bioText = document.querySelector("#profile-bio");
const usernameEdit = document.querySelector("#username-edit");
const pronounsInput = document.querySelector("#pronouns-input");
const genderInput = document.querySelector("#gender-input");
const editProfilePhoto = document.querySelector("#edit-profile-photo");
const editAvatarInitial = document.querySelector("#edit-avatar-initial");
const changeProfilePhotoButton = document.querySelector("#change-profile-photo");
const cancelProfileButton = document.querySelector("#cancel-profile");
const addProfileLinkButton = document.querySelector("#add-profile-link");

let pendingProfilePhoto = "";

function profileKey(username) {
    return "profile_" + String(username || "").toLowerCase();
}

function getSavedProfile(username) {

    try {
        return JSON.parse(localStorage.getItem(profileKey(username)) || "null") || {};
    } catch (error) {
        return {};
    }
}

function mapServerProfile(serverProfile) {

    let links = serverProfile.profile_links || [];

    if (typeof links === "string") {
        try {
            links = JSON.parse(links);
        } catch (error) {
            links = [];
        }
    }

    if (!Array.isArray(links)) {
        links = [];
    }

    return {
        name: serverProfile.display_name || "",
        displayUsername: serverProfile.profile_username || "",
        pronouns: serverProfile.pronouns || "",
        bio: serverProfile.bio || "",
        gender: serverProfile.gender || "",
        photo: serverProfile.profile_photo || "",
        links: links
    };
}

// Load the signed-in user's profile from MySQL.
async function loadProfileFromServer(user) {

    if (!user || !user.token) return;

    try {

        const result = await authenticatedRequest("/api/profile", "GET");

        if (!result.ok) {
            console.error("Profile loading failed:", result.data);
            return;
        }

        // Some API responses return { profile: {...} },
        // while others return the profile fields directly.
        const serverProfile = result.data.profile || result.data;
        const profile = mapServerProfile(serverProfile);

        ownFollowCounts = {
            followers: serverProfile.followers || 0,
            following: serverProfile.following || 0
        };

        updateOwnProfileCounts();

        // Do not apply an old response to a different signed-in account.
        const currentUser = getUser();

        if (!currentUser || currentUser.token !== user.token) return;

        const completedProfile = {
            name: profile.name || user.username,
            displayUsername: profile.displayUsername || user.username,
            pronouns: profile.pronouns,
            bio: profile.bio,
            gender: profile.gender,
            photo: profile.photo,
            links: profile.links
        };

        localStorage.setItem(
            profileKey(user.username),
            JSON.stringify(completedProfile)
        );

        localStorage.setItem("profileName", completedProfile.name);
        localStorage.setItem("profileBio", completedProfile.bio);

        restoreProfile(user.username);

    } catch (error) {
        console.error("Could not load profile from MySQL:", error);
    }
}

// Save the profile to MySQL first, then update the browser cache.
async function saveCurrentAccountProfile(data) {

    const user = getUser();

    if (!user || !user.token) {
        alert("Please sign in again before saving your profile.");
        return false;
    }

    const previous = getSavedProfile(user.username);
    const profile = Object.assign({}, previous, data);

    const payload = {
        display_name: profile.name || user.username,
        profile_username: profile.displayUsername || user.username,
        pronouns: profile.pronouns || "",
        bio: profile.bio || "",
        gender: profile.gender || "",
        profile_photo: profile.photo || "",
        profile_links: Array.isArray(profile.links) ? profile.links : []
    };

    try {

        const result = await authenticatedRequest(
            "/api/profile",
            "PUT",
            payload
        );

        if (!result.ok) {
            alert(result.data.message || "Could not save your profile to the database.");
            return false;
        }

        // Save the local copy only after the server confirms success.
        localStorage.setItem(profileKey(user.username), JSON.stringify(profile));
        localStorage.setItem("profileName", profile.name || user.username);
        localStorage.setItem("profileBio", profile.bio || "");

        return true;

    } catch (error) {

        console.error("Profile save error:", error);
        alert(error.message || CONNECT_ERROR);
        return false;
    }
}

function showProfileName(name) {

    const profileName = document.querySelector("#profile-name");
    if (profileName) profileName.textContent = name || "";

    const initial = String(name || "Y").charAt(0).toUpperCase();

    const avatarInitial = document.querySelector("#avatar-initial");
    if (avatarInitial) avatarInitial.textContent = initial;
    if (editAvatarInitial) editAvatarInitial.textContent = initial;

    document.querySelectorAll(".user-avatar").forEach(function(avatar) {

        if (avatar.id === "profile-avatar") return;

        const childImage = avatar.querySelector("img");
        const childInitial = avatar.querySelector("span");

        if (childInitial) {
            childInitial.textContent = initial;
        } else if (!childImage) {
            avatar.textContent = initial;
        }
    });
}

function showProfileBio(bio) {
    if (bioText) bioText.textContent = bio || "";
}

function displayProfilePhoto(photo) {

    const profilePhoto = document.querySelector("#profile-photo");
    const avatarInitial = document.querySelector("#avatar-initial");

    if (profilePhoto) {

        if (photo) {
            profilePhoto.src = photo;
            profilePhoto.hidden = false;
        } else {
            profilePhoto.removeAttribute("src");
            profilePhoto.hidden = true;
        }
    }

    if (avatarInitial) avatarInitial.hidden = !!photo;

    const avatarBox = document.querySelector("#profile-avatar");
    if (avatarBox) avatarBox.classList.toggle("has-photo", !!photo);

    if (editProfilePhoto) {

        if (photo) {
            editProfilePhoto.src = photo;
            editProfilePhoto.hidden = false;
        } else {
            editProfilePhoto.removeAttribute("src");
            editProfilePhoto.hidden = true;
        }
    }

    if (editAvatarInitial) editAvatarInitial.hidden = !!photo;
}

function restoreProfile(username) {

    const saved = getSavedProfile(username);
    const name = saved.name || username || "Creator";
    const bio = saved.bio || "";

    localStorage.setItem("profileName", name);
    localStorage.setItem("profileBio", bio);

    showProfileName(name);
    showProfileBio(bio);
    displayProfilePhoto(saved.photo || "");

    if (usernameEdit) {
        usernameEdit.value = saved.displayUsername || username || "";
    }

    if (pronounsInput) pronounsInput.value = saved.pronouns || "";
    if (genderInput) genderInput.value = saved.gender || "";

    pendingProfilePhoto = saved.photo || "";

    renderProfileLinks(saved.links || []);
}

function renderProfileLinks(links) {

    const container = document.querySelector("#profile-links");
    if (!container) return;

    container.textContent = "";

    (Array.isArray(links) ? links : []).forEach(function(link) {

        const anchor = document.createElement("a");
        anchor.href = link;
        anchor.textContent = link;
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer";

        container.appendChild(anchor);
    });
}

function openProfileEditor() {

    const user = getUser();
    if (!user || !profileForm) return;

    const saved = getSavedProfile(user.username);

    nameInput.value = saved.name || user.username;
    bioInput.value = saved.bio || "";

    if (usernameEdit) {
        usernameEdit.value = saved.displayUsername || user.username;
    }

    if (pronounsInput) pronounsInput.value = saved.pronouns || "";
    if (genderInput) genderInput.value = saved.gender || "";

    pendingProfilePhoto = saved.photo || "";

    displayProfilePhoto(pendingProfilePhoto);
    profileForm.hidden = false;
}

document.querySelector("#edit-profile").addEventListener("click", openProfileEditor);

if (cancelProfileButton) {

    cancelProfileButton.addEventListener("click", function() {

        const user = getUser();

        if (user) restoreProfile(user.username);

        profileForm.hidden = true;
    });
}

if (changeProfilePhotoButton) {

    changeProfilePhotoButton.addEventListener("click", function() {

        const input = document.querySelector("#profile-photo-input");
        if (input) input.click();
    });
}

if (addProfileLinkButton) {

    addProfileLinkButton.addEventListener("click", async function() {

        const user = getUser();
        if (!user) return;

        const saved = getSavedProfile(user.username);
        const links = Array.isArray(saved.links) ? saved.links.slice() : [];

        const entered = prompt("Enter your profile link (include https://):");
        if (!entered) return;

        let url = entered.trim();

        if (!/^https?:\/\//i.test(url)) {
            url = "https://" + url;
        }

        try {

            const parsed = new URL(url);

            if (!["http:", "https:"].includes(parsed.protocol)) {
                throw new Error("Invalid link");
            }

        } catch (error) {
            alert("Please enter a valid website link.");
            return;
        }

        if (links.length >= 5) {
            alert("You can add up to 5 profile links.");
            return;
        }

        links.push(url);

        const savedSuccessfully = await saveCurrentAccountProfile({
            links: links
        });

        if (savedSuccessfully) {
            renderProfileLinks(links);
            alert("Profile link saved!");
        }
    });
}

async function saveProfileChanges(event) {

    if (event) event.preventDefault();

    const user = getUser();

    if (!user) {
        alert("Please sign in before editing your profile.");
        return;
    }

    const name = nameInput.value.trim();

    if (!name) {
        alert("Please enter your name.");
        nameInput.focus();
        return;
    }

    const saveButton = document.querySelector("#save-profile");

    if (saveButton) {
        saveButton.disabled = true;
        saveButton.textContent = "Saving...";
    }

    const previous = getSavedProfile(user.username);

    const profileData = {
        name: name,
        bio: bioInput.value.trim(),
        displayUsername: usernameEdit
            ? usernameEdit.value.trim()
            : user.username,
        pronouns: pronounsInput ? pronounsInput.value.trim() : "",
        gender: genderInput ? genderInput.value : "",
        photo: pendingProfilePhoto,
        links: Array.isArray(previous.links) ? previous.links : []
    };

    try {

        const savedSuccessfully = await saveCurrentAccountProfile(profileData);

        if (!savedSuccessfully) return;

        showProfileName(profileData.name);
        showProfileBio(profileData.bio);
        displayProfilePhoto(profileData.photo);

        profileForm.hidden = true;

        if (accountMessage) {
            accountMessage.textContent = "Profile updated successfully!";

            clearTimeout(messageTimer);

            messageTimer = setTimeout(function() {
                accountMessage.textContent = "";
            }, 3000);
        }

    } finally {

        if (saveButton) {
            saveButton.disabled = false;
            saveButton.textContent = "Save";
        }
    }
}

document.querySelector("#save-profile").addEventListener(
    "click",
    saveProfileChanges
);


// ===================================
// 14. REMEMBER THE THEME
// ===================================

if (localStorage.getItem("theme") === "dark") {
    themeButton.click();
}

themeButton.addEventListener("click", function() {

    localStorage.setItem(
        "theme",
        document.body.classList.contains("dark") ? "dark" : "light"
    );
});


// ===================================
// 15. WALLET PAYMENT OPTION (DEMO ONLY)
// ===================================

const MIN_WITHDRAW = 50;

async function offerLegacyWalletMigration() {

    if (legacyMigrationPrompted || !serverWallet) return;

    const saved = readEarnings();
    const counts = {
        correct: Math.max(0, Math.floor(Number(saved.correct) || 0)),
        wrong: Math.max(0, Math.floor(Number(saved.wrong) || 0)),
        skipped: Math.max(0, Math.floor(Number(saved.skipped) || 0))
    };

    if (!counts.correct && !counts.wrong && !counts.skipped) return;
    if (serverWallet.correct || serverWallet.wrong || serverWallet.skipped) return;

    legacyMigrationPrompted = true;

    const amount = formatRupees(counts.correct * CAPTCHA_RATE);
    if (!window.confirm(
        "Import this device's old earnings (" + amount +
        ") into your shared account wallet?"
    )) return;

    const key = window.prompt(
        "Enter the one-time WALLET_MIGRATION_KEY configured in backend .env."
    );
    if (!key) return;

    const message = document.querySelector("#withdraw-message");

    try {
        const result = await authenticatedRequest(
            "/api/wallet/migrate-legacy",
            "POST",
            {
                key: key,
                correct: counts.correct,
                wrong: counts.wrong,
                skipped: counts.skipped
            }
        );

        if (!result.ok) {
            throw new Error(result.data.message || "Could not import the old wallet.");
        }

        syncServerWallet(result.data.wallet);
        message.textContent = "Old earnings imported into your shared wallet.";
    } catch (error) {
        legacyMigrationPrompted = false;
        message.textContent = error.message || CONNECT_ERROR;
    }
}

async function loadWithdrawals(allowLegacyMigration) {

    const user = getUser();

    if (!user || !user.token) {
        serverWallet = null;
        serverWithdrawals = [];
        updateEarningsUI();
        return;
    }

    try {
        const result = await authenticatedRequest("/api/withdrawals", "GET");

        if (!result.ok) {
            throw new Error(result.data.message || "Could not load your wallet.");
        }

        serverWithdrawals = result.data.withdrawals || [];
        syncServerWallet(result.data.wallet);

        const message = document.querySelector("#withdraw-message");
        if (message) message.textContent = "";

        if (allowLegacyMigration) await offerLegacyWalletMigration();
    } catch (error) {
        const message = document.querySelector("#withdraw-message");
        if (message) message.textContent = error.message || CONNECT_ERROR;
    }
}

function renderTransactions() {

    const box = document.querySelector("#transaction-list");
    box.textContent = "";

    const rows = [];

    serverWithdrawals.forEach(function(w) {

        let sub;
        if (w.status === "pending") {
            sub = "Verifying until " + new Date(w.verify_after * 1000).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
        } else if (w.status === "paid") {
            sub = "Sent to your account";
        } else {
            sub = w.note || "Rejected, amount returned";
        }

        const where = w.method === "UPI"
            ? w.upi_id
            : "Bank ••••" + (w.account_last4 || "");

        rows.push({
            title: "Withdrawal via " + w.method,
            sub: where + " · " + sub,
            amount: "- " + formatRupees(w.amount),
            cls: "minus",
            status: w.status
        });
    });

    if (serverWallet && serverWallet.correct > 0) {
        rows.push({
            title: "Caption earnings (" + serverWallet.correct + " correct)",
            sub: "",
            amount: "+ " + formatRupees(serverWallet.earned),
            cls: "plus",
            status: ""
        });
    }

    if (!rows.length) {
        box.textContent = "No transactions yet.";
        return;
    }

    rows.forEach(function(r) {

        const row = document.createElement("div");
        row.className = "tx-row";

        const left = document.createElement("div");
        left.className = "tx-left";

        const title = document.createElement("span");
        title.textContent = r.title;
        left.appendChild(title);

        if (r.sub) {
            const small = document.createElement("small");
            small.textContent = r.sub;
            left.appendChild(small);
        }

        const right = document.createElement("div");
        right.className = "tx-right";

        const money = document.createElement("b");
        money.className = r.cls;
        money.textContent = r.amount;
        right.appendChild(money);

        if (r.status) {
            const badge = document.createElement("span");
            badge.className = "tx-badge " + r.status;
            badge.textContent = r.status.toUpperCase();
            right.appendChild(badge);
        }

        row.append(left, right);
        box.appendChild(row);
    });
}

document.querySelectorAll("input[name='payment-method']").forEach(function(radio) {
    radio.addEventListener("change", function() {
        const bank = document.querySelector("input[name='payment-method']:checked").value === "Bank transfer";
        document.querySelector("#upi-fields").hidden = bank;
        document.querySelector("#bank-fields").hidden = !bank;
    });
});

document.querySelector("#withdraw-btn").addEventListener("click", async function() {

    const button = this;
    const message = document.querySelector("#withdraw-message");
    const user = getUser();

    if (!user || !user.token) {
        message.textContent = "Please sign in to withdraw.";
        return;
    }

    const selectedMethod = document.querySelector("input[name='payment-method']:checked");
    const method = selectedMethod ? selectedMethod.value : "UPI";
    const amount = Number(document.querySelector("#withdraw-amount").value);
    const balance = currentBalance();

    if (!amount || amount <= 0) {
        message.textContent = "Enter an amount to withdraw.";
        return;
    }
    if (amount < MIN_WITHDRAW) {
        message.textContent = "Minimum withdrawal is " + formatRupees(MIN_WITHDRAW) + ".";
        return;
    }
    if (amount > balance) {
        message.textContent = "Not enough balance. You have " + formatRupees(balance) + ".";
        return;
    }

    const body = { amount: amount, method: method };

    if (method === "UPI") {
        body.upi_id = document.querySelector("#wd-upi").value.trim();
    } else {
        body.account_name = document.querySelector("#wd-name").value.trim();
        body.account_number = document.querySelector("#wd-account").value.trim();
        body.ifsc = document.querySelector("#wd-ifsc").value.trim().toUpperCase();
    }

    button.disabled = true;
    message.textContent = "";

    try {
        const result = await authenticatedRequest("/api/withdrawals", "POST", body);

        if (!result.ok) {
            message.textContent = result.data.message || "Could not send your withdrawal.";
            return;
        }

        document.querySelector("#withdraw-amount").value = "";

        await loadWithdrawals();

        message.textContent =
            "Your " + formatRupees(amount) + " withdrawal is pending. " +
            "It is being verified for 24 hours, then the money is sent to your account. " +
            "Remaining balance " + formatRupees(currentBalance()) + ".";

    } catch (error) {
        message.textContent = CONNECT_ERROR;
    } finally {
        button.disabled = false;
    }
});


// ===================================
// 16. SIGN IN, CREATE ACCOUNT
// AND FORGOT PASSWORD
// ===================================

function renderAccount() {

    const user = getUser();
    updateEarningsUI();
    loadWithdrawals();

    authSection.hidden = !!user;
    profileView.hidden = !user;

    const emailDisplay = document.querySelector("#profile-email");

    const menuBox = document.querySelector("#profile-menu-container");
    if (menuBox) menuBox.hidden = !user;

    if (user) {

        restoreProfile(user.username);

        if (emailDisplay) {
            emailDisplay.textContent = user.email || "";
        }

        // Get the latest profile from MySQL.
        loadProfileFromServer(user);
        loadMyVideos(user);

    } else {

        ownFollowCounts = { followers: 0, following: 0 };
        updateOwnProfileCounts();

        renderMyVideos([]);
        showProfileName("Y");
        showProfileBio("");
        displayProfilePhoto("");

        if (emailDisplay) emailDisplay.textContent = "";
    }

    loadReels(true);
}


// REGISTER AND SIGN IN

registerForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const wasSignIn = signInMode;

    const username = usernameInput.value.trim();
    const email = emailInput.value.trim();
    const phone = phoneInput.value.trim();
    const password = passwordInput.value;

    const path = wasSignIn ? "/api/login" : "/api/register";

    const body = wasSignIn
        ? { login: username, password: password }
        : {
            username: username,
            email: email,
            phone: phone,
            password: password
        };

    registerMessage.textContent = wasSignIn
        ? "Signing in..."
        : "Creating account...";

    registerButton.disabled = true;

    try {

        const result = await postJSON(path, body);

        if (result.ok) {

            const accountName = result.data.username || username;
            const accountEmail = result.data.email || email;
            const token = result.data.token;

            // The backend must return an authentication token.
            if (!token) {
                registerMessage.textContent =
                    "The server did not return a login token. Please check your backend.";
                return;
            }

            // Never store the password in localStorage.
            saveUser({
                username: accountName,
                email: accountEmail,
                token: token
            });

            registerForm.reset();

            setAuthMode(false);

            accountMessage.textContent = result.data.message ||
                (wasSignIn
                    ? "Signed in successfully!"
                    : "CreatorEarn account created successfully!");

            clearTimeout(messageTimer);

            messageTimer = setTimeout(function() {
                accountMessage.textContent = "";
            }, 3000);

            renderAccount();

        } else {

            registerMessage.textContent = result.data.message ||
                (wasSignIn
                    ? "Could not sign in."
                    : "Could not create the account.");
        }

    } catch (error) {

        registerMessage.textContent = CONNECT_ERROR;

    } finally {

        registerButton.disabled = false;
    }
});


// ===================================
// 17. FORGOT PASSWORD
// ===================================

function showField(input, visible) {
    input.hidden = !visible;
    input.required = visible;
}

var forgotFromMenu = false;

function showForgotStep(step) {

    forgotStep = step;

    registerForm.hidden = true;
    forgotForm.hidden = false;

    authTitle.textContent =
        [forgotFromMenu ? "Change Password" : "Forgot Password", "Enter OTP", "New Password"][step - 1];

    forgotBack.textContent = forgotFromMenu ? "Cancel" : "Back to sign in";

    forgotButton.textContent =
        ["Send OTP", "Verify OTP", "Change Password"][step - 1];

    showField(forgotContact, step === 1);
    showField(forgotOtp, step === 2);
    showField(forgotNew, step === 3);
    showField(forgotConfirm, step === 3);

    forgotResend.hidden = step !== 2;
}

function closeForgot() {

    forgotForm.reset();

    resetToken = "";
    forgotStep = 0;

    forgotForm.hidden = true;

    if (forgotFromMenu) {
        forgotFromMenu = false;
        authSection.hidden = !!getUser() ? true : false;
        profileView.hidden = !getUser();
        registerForm.hidden = false;
        return;
    }

    registerForm.hidden = false;

    setAuthMode(true);
}

forgotLink.addEventListener("click", function() {

    registerMessage.textContent = "";
    showForgotStep(1);
});

forgotBack.addEventListener("click", closeForgot);

async function requestOtp() {

    registerMessage.textContent = "Sending OTP...";

    const result = await postJSON("/api/forgot-password", {
        contact: forgotContact.value.trim()
    });

    registerMessage.textContent = result.data.message || "";

    return result.ok;
}

forgotResend.addEventListener("click", async function() {

    forgotResend.disabled = true;

    try {
        await requestOtp();
    } catch (error) {
        registerMessage.textContent = CONNECT_ERROR;
    } finally {
        forgotResend.disabled = false;
    }
});

forgotForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    forgotButton.disabled = true;

    try {

        if (forgotStep === 1) {

            if (await requestOtp()) {
                showForgotStep(2);
            }

        } else if (forgotStep === 2) {

            registerMessage.textContent = "Checking OTP...";

            const result = await postJSON("/api/verify-otp", {
                contact: forgotContact.value.trim(),
                otp: forgotOtp.value.trim()
            });

            registerMessage.textContent =
                result.data.message || "Wrong or expired OTP.";

            if (result.ok) {
                resetToken = result.data.reset_token;
                showForgotStep(3);
            }

        } else if (forgotStep === 3) {

            if (forgotNew.value !== forgotConfirm.value) {
                registerMessage.textContent =
                    "The two passwords do not match.";
                return;
            }

            registerMessage.textContent = "Changing password...";

            const result = await postJSON("/api/reset-password", {
                reset_token: resetToken,
                new_password: forgotNew.value
            });

            if (result.ok) {

                const fromMenu = forgotFromMenu;

                closeForgot();

                if (fromMenu) {
                    registerMessage.textContent = "";
                    accountMessage.textContent = "Password changed successfully!";
                    clearTimeout(messageTimer);
                    messageTimer = setTimeout(function() {
                        accountMessage.textContent = "";
                    }, 4000);
                } else {
                    registerMessage.textContent =
                        "Password changed successfully! Please sign in.";
                }

            } else {

                registerMessage.textContent =
                    result.data.message || "Could not change the password.";
            }
        }

    } catch (error) {

        registerMessage.textContent = CONNECT_ERROR;

    } finally {

        forgotButton.disabled = false;
    }
});


// ===================================
// 18. ACCOUNT MENU
// ===================================

const menuContainer = document.querySelector("#profile-menu-container");
const menuToggle = document.querySelector("#profile-menu-toggle");
const profileMenu = document.querySelector("#profile-menu");

function closeProfileMenu() {
    profileMenu.hidden = true;
    menuToggle.setAttribute("aria-expanded", "false");
}

menuToggle.addEventListener("click", function(event) {

    event.stopPropagation();

    const willOpen = profileMenu.hidden;

    profileMenu.hidden = !willOpen;
    menuToggle.setAttribute("aria-expanded", willOpen ? "true" : "false");
});

document.addEventListener("click", function(event) {

    if (!menuContainer.contains(event.target)) {
        closeProfileMenu();
    }
});

document.addEventListener("keydown", function(event) {

    if (event.key === "Escape") {
        closeProfileMenu();
    }
});

function showMenuNote(text) {

    closeProfileMenu();
    openPage("Profile");

    accountMessage.textContent = text;

    clearTimeout(messageTimer);

    messageTimer = setTimeout(function() {
        accountMessage.textContent = "";
    }, 3000);
}

document.querySelector("#change-password-menu").addEventListener("click", function() {
    closeProfileMenu();
    openPage("Profile");

    forgotFromMenu = true;
    forgotForm.reset();
    registerMessage.textContent = "";

    authSection.hidden = false;
    profileView.hidden = true;
    registerForm.hidden = true;

    showForgotStep(1);
});

document.querySelector("#two-step-menu").addEventListener("click", function() {
    showMenuNote("Two-Step Authentication is not available yet.");
});


// ===================================
// 19. SECURE SIGN OUT
// ===================================

document.querySelector("#logout-btn").addEventListener("click", async function() {

    closeProfileMenu();

    const user = getUser();

    // Ask Flask to invalidate the session token.
    if (user && user.token) {

        try {
            await authenticatedRequest("/api/logout", "POST");
        } catch (error) {
            console.error("Server logout request failed:", error);
        }
    }

    // Clear the signed-in account from this browser.
    localStorage.removeItem("creatorUser");
    localStorage.removeItem("profileName");
    localStorage.removeItem("profileBio");

    showProfileBio("");

    if (profileForm) {
        profileForm.hidden = true;
    }

    if (accountMessage) {
        accountMessage.textContent = "";
    }

    closeForgot();
    renderAccount();
    openPage("Profile");
});


// ===================================
// 20. INITIAL ACCOUNT DISPLAY
// ===================================

renderAccount();


// ===================================
// 21. PROFILE PHOTO UPLOAD
// ===================================

const profileAvatar = document.querySelector("#profile-avatar");
const profilePhotoInput = document.querySelector("#profile-photo-input");
const profilePhoto = document.querySelector("#profile-photo");
const avatarInitial = document.querySelector("#avatar-initial");

const photoViewer = document.querySelector("#photo-viewer");
const photoViewerImg = document.querySelector("#photo-viewer-img");
const photoViewerClose = document.querySelector("#photo-viewer-close");

function openPhotoViewer() {

    if (!profilePhoto || profilePhoto.hidden || !profilePhoto.getAttribute("src")) {
        return;
    }

    photoViewerImg.src = profilePhoto.getAttribute("src");
    photoViewer.hidden = false;
}

function closePhotoViewer() {

    photoViewer.hidden = true;
    photoViewerImg.removeAttribute("src");
}

if (profileAvatar) {
    profileAvatar.addEventListener("click", openPhotoViewer);
}

photoViewerClose.addEventListener("click", closePhotoViewer);

photoViewer.addEventListener("click", function(event) {

    if (event.target === photoViewer) {
        closePhotoViewer();
    }
});

document.addEventListener("keydown", function(event) {

    if (event.key === "Escape") {
        closePhotoViewer();
    }
});

if (profilePhotoInput) {

    profilePhotoInput.addEventListener("change", function() {

        const file = this.files && this.files[0];
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            alert("Please select an image file.");
            this.value = "";
            return;
        }

        if (file.size > 2 * 1024 * 1024) {
            alert("Please choose an image smaller than 2 MB.");
            this.value = "";
            return;
        }

        const reader = new FileReader();

        reader.onload = async function() {

            pendingProfilePhoto = reader.result;

            displayProfilePhoto(pendingProfilePhoto);

            const user = getUser();

            // If the editor is closed, save the photo immediately to MySQL.
            if (user && (!profileForm || profileForm.hidden)) {

                const savedSuccessfully = await saveCurrentAccountProfile({
                    photo: pendingProfilePhoto
                });

                if (!savedSuccessfully) {
                    restoreProfile(user.username);
                }
            }

            // If the editor is open, the photo will be saved
            // together with the other profile fields.
            displayProfilePhoto(pendingProfilePhoto);
        };

        reader.onerror = function() {
            alert("Could not read this image. Please try another one.");
        };

        reader.readAsDataURL(file);

        this.value = "";
    });
}

// Restore the signed-in user's saved profile.
const activeUserForProfilePhoto = getUser();

if (activeUserForProfilePhoto) {
    restoreProfile(activeUserForProfilePhoto.username);
}


// ===== Reels-style viewer for profile videos =====
const videoViewer = document.querySelector("#video-viewer");
const videoViewerFeed = document.querySelector("#video-viewer-feed");
const videoViewerClose = document.querySelector("#video-viewer-close");
const videoViewerMute = document.querySelector("#video-viewer-mute");
const videoViewerMore = document.querySelector("#video-viewer-more");
const viewerMenu = document.querySelector("#viewer-menu");
const viewerDialog = document.querySelector("#viewer-dialog");
const viewerDialogBox = document.querySelector("#viewer-dialog-box");
const viewerToast = document.querySelector("#viewer-toast");
let viewerMuted = false;
let viewerList = [];
let viewerMode = "mine";
let viewerCreator = null;
let viewerObserver = null;
let viewerIndex = 0;
let toastTimer = null;

function showViewerToast(message) {
    viewerToast.textContent = message;
    viewerToast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function() { viewerToast.hidden = true; }, 2200);
}

function currentVideo() {
    return viewerList[viewerIndex] || null;
}

function videoLink(savedVideo) {
    return API_URL + savedVideo.video_url;
}

async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch (error) {
        const box = document.createElement("textarea");
        box.value = text;
        box.style.position = "fixed";
        box.style.opacity = "0";
        document.body.appendChild(box);
        box.select();
        let done = false;
        try { done = document.execCommand("copy"); } catch (e) { done = false; }
        box.remove();
        return done;
    }
}

function updateItemActions(item, savedVideo) {

    const likeButton = item.querySelector(".viewer-like");
    const commentButton = item.querySelector(".viewer-comment");

    likeButton.querySelector(".icon").textContent = savedVideo.liked ? "❤️" : "🤍";
    if (viewerMode === "creator") {
        likeButton.querySelector(".count").textContent =
            savedVideo.hide_likes ? "" : String(savedVideo.likes);
    } else {
        likeButton.querySelector(".count").textContent =
            String(savedVideo.likes) + (savedVideo.hide_likes ? " 🙈" : "");
    }

    commentButton.querySelector(".icon").textContent = savedVideo.comments_off ? "🚫" : "💬";
    commentButton.querySelector(".count").textContent =
        savedVideo.comments_off ? "Off" : String(savedVideo.comments);

    const caption = item.querySelector(".viewer-caption");
    if (caption) caption.textContent = savedVideo.caption;

    const metadata = item.querySelector(".viewer-meta");
    const username = item.querySelector(".viewer-username");
    if (metadata) {
        metadata.hidden = !savedVideo.caption && !(username && username.textContent);
    }
}

function refreshViewerItem(index) {
    const items = videoViewerFeed.querySelectorAll(".viewer-item");
    if (items[index]) updateItemActions(items[index], viewerList[index]);
}

async function saveVideoChanges(index, changes) {

    const savedVideo = viewerList[index];

    try {
        const result = await authenticatedRequest(
            "/api/my-videos/" + savedVideo.id, "PUT", changes
        );

        if (!result.ok) {
            throw new Error(result.data.message || "Could not save the change.");
        }

        Object.assign(savedVideo, changes);
        renderMyVideos(myVideos);
        refreshViewerItem(index);
        return true;

    } catch (error) {
        showViewerToast(error.message || "Could not save the change.");
        return false;
    }
}

async function likeViewerVideo(index, item) {

    const savedVideo = viewerList[index];

    if (!savedVideo || savedVideo.liked || item.dataset.likePending === "true") {
        return;
    }

    item.dataset.likePending = "true";

    try {
        const path = viewerMode === "creator" ? "/api/reels/" : "/api/my-videos/";
        const result = await authenticatedRequest(
            path + savedVideo.id + "/like", "POST"
        );

        if (!result.ok) {
            throw new Error(result.data.message || "Could not like this reel.");
        }

        savedVideo.liked = result.data.liked;
        savedVideo.likes = result.data.likes;
        updateItemActions(item, savedVideo);
    } catch (error) {
        showViewerToast(error.message || "Could not like this reel.");
    } finally {
        delete item.dataset.likePending;
    }
}

function buildViewerItem(savedVideo, index) {

    const item = document.createElement("div");
    item.className = "viewer-item";

    const video = document.createElement("video");
    video.src = videoLink(savedVideo);
    applyVideoLook(video, savedVideo);
    video.loop = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.muted = viewerMuted;

    const pauseIcon = document.createElement("span");
    pauseIcon.className = "viewer-pause-icon";
    pauseIcon.textContent = "▶";

    const actions = document.createElement("div");
    actions.className = "viewer-actions";
    actions.innerHTML =
        '<button type="button" class="viewer-like"><span class="icon"></span><span class="count"></span></button>' +
        '<button type="button" class="viewer-comment"><span class="icon"></span><span class="count"></span></button>';

    const caption = document.createElement("div");
    caption.className = "viewer-caption";

    const creatorUsername = viewerMode === "creator" && viewerCreator
        ? viewerCreator.profile_username || viewerCreator.username
        : "";
    const user = getUser();
    const savedProfile = user ? getSavedProfile(user.username) : {};
    const username = creatorUsername ||
        savedProfile.displayUsername ||
        (user && user.username) ||
        "";

    const metadata = document.createElement("div");
    metadata.className = "viewer-meta";

    const usernameLabel = document.createElement("strong");
    usernameLabel.className = "viewer-username";
    usernameLabel.textContent = username ? "@" + username : "";
    metadata.hidden = !username && !savedVideo.caption;

    metadata.append(usernameLabel, caption);
    item.append(video, pauseIcon, actions, metadata);
    updateItemActions(item, savedVideo);

    let lastTapAt = 0;
    let lastTapX = 0;
    let lastTapY = 0;

    item.addEventListener("click", function(event) {
        const now = Date.now();

        if (event && event.detail !== 0) {
            const closeToLastTap =
                Math.abs(event.clientX - lastTapX) < 48 &&
                Math.abs(event.clientY - lastTapY) < 48;

            if (now - lastTapAt < 350 && closeToLastTap) {
                lastTapAt = 0;
                likeViewerVideo(index, item);
            } else {
                lastTapAt = now;
                lastTapX = event.clientX;
                lastTapY = event.clientY;
            }
        }

        if (video.paused) {
            video.play().catch(function() {});
        } else {
            video.pause();
        }
    });

    actions.addEventListener("click", function(event) { event.stopPropagation(); });

    actions.querySelector(".viewer-like").addEventListener("click", async function() {
        try {
            const result = await authenticatedRequest(
                (viewerMode === "creator" ? "/api/reels/" : "/api/my-videos/") + savedVideo.id + "/like", "POST"
            );
            if (!result.ok) throw new Error(result.data.message || "Could not like.");
            savedVideo.liked = result.data.liked;
            savedVideo.likes = result.data.likes;
            updateItemActions(item, savedVideo);
        } catch (error) {
            showViewerToast(error.message);
        }
    });

    actions.querySelector(".viewer-comment").addEventListener("click", function() {
        viewerIndex = index;
        openCommentsDialog();
    });

    video.addEventListener("play", function() { item.classList.remove("paused"); });
    video.addEventListener("pause", function() { item.classList.add("paused"); });

    return item;
}

function openVideoViewer(startIndex, list, mode, creator) {

    viewerMode = mode || "mine";
    viewerCreator = creator || null;
    viewerList = list || myVideos;

    if (!viewerList.length) return;

    document.querySelectorAll("video").forEach(function(v) { v.pause(); });

    videoViewerFeed.textContent = "";
    videoViewerMute.textContent = viewerMuted ? "🔇" : "🔊";
    viewerIndex = Math.min(startIndex, viewerList.length - 1);

    viewerList.forEach(function(savedVideo, index) {
        videoViewerFeed.appendChild(buildViewerItem(savedVideo, index));
    });

    videoViewer.hidden = false;
    document.body.classList.add("viewer-open");

    if (viewerObserver) viewerObserver.disconnect();

    const items = videoViewerFeed.querySelectorAll(".viewer-item");

    viewerObserver = new IntersectionObserver(function(entries) {

        entries.forEach(function(entry) {

            const video = entry.target.querySelector("video");

            if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {

                viewerIndex = Array.prototype.indexOf.call(items, entry.target);

                // only one video plays at a time
                videoViewerFeed.querySelectorAll("video").forEach(function(other) {
                    if (other !== video) other.pause();
                });

                video.muted = viewerMuted;
                const attempt = video.play();
                if (attempt) {
                    attempt.catch(function() {
                        video.muted = true;
                        video.play().catch(function() {});
                    });
                }

            } else {
                video.pause();
                if (!entry.isIntersecting) video.currentTime = 0;
            }
        });

    }, { root: videoViewerFeed, threshold: [0, 0.6, 1] });

    items.forEach(function(item) { viewerObserver.observe(item); });

    videoViewerFeed.scrollTop = items[viewerIndex].offsetTop;
}

function closeVideoViewer() {

    if (videoViewer.hidden) return;

    closeViewerMenu();
    closeViewerDialog();

    if (viewerObserver) {
        viewerObserver.disconnect();
        viewerObserver = null;
    }

    videoViewerFeed.querySelectorAll("video").forEach(function(v) {
        v.pause();
        v.removeAttribute("src");
        v.load();
    });

    videoViewerFeed.textContent = "";
    videoViewer.hidden = true;
    document.body.classList.remove("viewer-open");
}

// ----- three dots menu -----
function openViewerMenu() {

    const savedVideo = currentVideo();
    if (!savedVideo) return;

    viewerMenu.querySelector('[data-vaction="grid"]').textContent =
        savedVideo.hidden_from_grid ? "Add back to profile grid" : "Remove from profile grid";
    viewerMenu.querySelector('[data-vaction="likes"]').textContent =
        savedVideo.hide_likes ? "Unhide like count to others" : "Hide like count to others";
    viewerMenu.querySelector('[data-vaction="comments"]').textContent =
        savedVideo.comments_off ? "Turn on commenting" : "Turn off commenting";

    const ownerOnly = ["delete", "edit", "grid", "likes", "comments"];

    ownerOnly.forEach(function(name) {
        viewerMenu.querySelector('[data-vaction="' + name + '"]').hidden =
            viewerMode === "creator";
    });

    viewerMenu.hidden = false;
}

function closeViewerMenu() {
    viewerMenu.hidden = true;
}

videoViewerMore.addEventListener("click", function(event) {
    event.stopPropagation();
    if (viewerMenu.hidden) {
        openViewerMenu();
    } else {
        closeViewerMenu();
    }
});

viewerMenu.addEventListener("click", function(event) { event.stopPropagation(); });

videoViewer.addEventListener("click", function() { closeViewerMenu(); });

// ----- dialogs -----
function closeViewerDialog() {
    viewerDialog.hidden = true;
    viewerDialogBox.textContent = "";
}

function openViewerDialog(title) {

    viewerDialogBox.textContent = "";

    const heading = document.createElement("h3");
    heading.textContent = title;
    viewerDialogBox.appendChild(heading);

    viewerDialog.hidden = false;

    return viewerDialogBox;
}

function dialogButton(label, className, handler) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.className = className || "";
    button.addEventListener("click", handler);
    return button;
}

viewerDialog.addEventListener("click", function(event) {
    if (event.target === viewerDialog) closeViewerDialog();
});

function openEditDialog() {

    const savedVideo = currentVideo();
    const index = viewerIndex;
    const box = openViewerDialog("Edit caption");

    const textarea = document.createElement("textarea");
    textarea.id = "edit-caption-input";
    textarea.maxLength = 2200;
    textarea.rows = 5;
    textarea.value = savedVideo.caption;

    const row = document.createElement("div");
    row.className = "dialog-actions";
    row.append(
        dialogButton("Cancel", "", closeViewerDialog),
        dialogButton("Save", "primary", async function() {
            const ok = await saveVideoChanges(index, { caption: textarea.value.trim() });
            if (ok) {
                closeViewerDialog();
                showViewerToast("Caption updated");
            }
        })
    );

    box.append(textarea, row);
    textarea.focus();
}

function openAboutDialog() {

    const user = getUser() || {};
    const nameElement = document.querySelector("#profile-name");
    const box = openViewerDialog("About this account");

    const rows = viewerMode === "creator" && viewerCreator
        ? [
            ["Name", viewerCreator.display_name || viewerCreator.username],
            ["Username", "@" + (viewerCreator.profile_username || viewerCreator.username)],
            ["Videos", String(viewerList.length)]
        ]
        : [
            ["Name", (nameElement && nameElement.textContent) || user.username || ""],
            ["Username", "@" + (user.username || "")],
            ["Email", user.email || ""],
            ["Videos", String(viewerList.length)]
        ];

    rows.forEach(function(pair) {
        const row = document.createElement("div");
        row.className = "about-row";
        const label = document.createElement("span");
        label.textContent = pair[0];
        const value = document.createElement("strong");
        value.textContent = pair[1];
        row.append(label, value);
        box.appendChild(row);
    });

    const actions = document.createElement("div");
    actions.className = "dialog-actions";
    actions.appendChild(dialogButton("Close", "primary", closeViewerDialog));
    box.appendChild(actions);
}

function openEmbedDialog() {

    const savedVideo = currentVideo();
    const box = openViewerDialog("Embed");

    const code = '<video src="' + videoLink(savedVideo) +
        '" controls playsinline width="320"></video>';

    const textarea = document.createElement("textarea");
    textarea.id = "embed-code";
    textarea.readOnly = true;
    textarea.rows = 4;
    textarea.value = code;

    const row = document.createElement("div");
    row.className = "dialog-actions";
    row.append(
        dialogButton("Close", "", closeViewerDialog),
        dialogButton("Copy code", "primary", async function() {
            const ok = await copyText(code);
            closeViewerDialog();
            showViewerToast(ok ? "Embed code copied" : "Could not copy");
        })
    );

    box.append(textarea, row);
    textarea.select();
}

async function openCommentsDialog() {

    const savedVideo = currentVideo();
    const index = viewerIndex;

    if (savedVideo.comments_off) {
        showViewerToast("Commenting is turned off");
        return;
    }

    const box = openViewerDialog("Comments");

    const list = document.createElement("div");
    list.className = "comment-list";
    list.id = "comment-list";

    const form = document.createElement("div");
    form.className = "comment-form";

    const input = document.createElement("input");
    input.type = "text";
    input.id = "comment-input";
    input.maxLength = 500;
    input.placeholder = "Add a comment";

    const post = dialogButton("Post", "primary", async function() {
        const text = input.value.trim();
        if (!text) return;
        try {
            const result = await authenticatedRequest(
                (viewerMode === "creator" ? "/api/reels/" : "/api/my-videos/") + savedVideo.id + "/comments", "POST", { text: text }
            );
            if (!result.ok) throw new Error(result.data.message || "Could not comment.");
            input.value = "";
            savedVideo.comments += 1;
            refreshViewerItem(index);
            await loadComments();
        } catch (error) {
            showViewerToast(error.message);
        }
    });

    input.addEventListener("keydown", function(event) {
        if (event.key === "Enter") post.click();
    });

    form.append(input, post);

    const actions = document.createElement("div");
    actions.className = "dialog-actions";
    actions.appendChild(dialogButton("Close", "", closeViewerDialog));

    box.append(list, form, actions);

    async function loadComments() {
        try {
            const result = await authenticatedRequest(
                (viewerMode === "creator" ? "/api/reels/" : "/api/my-videos/") + savedVideo.id + "/comments", "GET"
            );
            if (!result.ok) throw new Error(result.data.message || "Could not load comments.");
            list.textContent = "";
            if (!result.data.comments.length) {
                list.textContent = "No comments yet.";
            }
            result.data.comments.forEach(function(comment) {
                const row = document.createElement("div");
                row.className = "comment-row";
                const name = document.createElement("strong");
                name.textContent = comment.username;
                const text = document.createElement("span");
                text.textContent = " " + comment.text;
                row.append(name, text);
                list.appendChild(row);
            });
            list.scrollTop = list.scrollHeight;
        } catch (error) {
            showViewerToast(error.message);
        }
    }

    await loadComments();
    input.focus();
}

// ----- menu actions -----
async function runViewerAction(action) {

    const savedVideo = currentVideo();
    if (!savedVideo) return;

    const index = viewerIndex;
    closeViewerMenu();

    if (action === "delete") {

        if (!confirm("Delete this video? This cannot be undone.")) return;

        try {
            const result = await authenticatedRequest(
                "/api/my-videos/" + savedVideo.id, "DELETE"
            );
            if (!result.ok) throw new Error(result.data.message || "Could not delete.");

            myVideos.splice(index, 1);
            renderMyVideos(myVideos);

            if (!myVideos.length) {
                closeVideoViewer();
            } else {
                openVideoViewer(Math.min(index, myVideos.length - 1));
            }

            showViewerToast("Video deleted");

        } catch (error) {
            showViewerToast(error.message);
        }

    } else if (action === "edit") {
        openEditDialog();

    } else if (action === "grid") {
        const hide = !savedVideo.hidden_from_grid;
        if (await saveVideoChanges(index, { hidden_from_grid: hide })) {
            showViewerToast(hide ? "Removed from profile grid" : "Added back to profile grid");
        }

    } else if (action === "likes") {
        const hide = !savedVideo.hide_likes;
        if (await saveVideoChanges(index, { hide_likes: hide })) {
            showViewerToast(hide ? "Like count hidden from others" : "Like count visible to others");
        }

    } else if (action === "comments") {
        const off = !savedVideo.comments_off;
        if (await saveVideoChanges(index, { comments_off: off })) {
            showViewerToast(off ? "Commenting turned off" : "Commenting turned on");
        }

    } else if (action === "about") {
        openAboutDialog();

    } else if (action === "share") {
        const link = videoLink(savedVideo);
        if (navigator.share) {
            try {
                await navigator.share({ title: "CreatorEarn video", text: savedVideo.caption, url: link });
                return;
            } catch (error) {
                if (error && error.name === "AbortError") return;
            }
        }
        const ok = await copyText(link);
        showViewerToast(ok ? "Link copied" : "Could not share");

    } else if (action === "copy") {
        const ok = await copyText(videoLink(savedVideo));
        showViewerToast(ok ? "Link copied" : "Could not copy");

    } else if (action === "embed") {
        openEmbedDialog();
    }
}

viewerMenu.querySelectorAll("[data-vaction]").forEach(function(button) {
    button.addEventListener("click", function() {
        runViewerAction(button.dataset.vaction);
    });
});

videoViewerClose.addEventListener("click", closeVideoViewer);

videoViewerMute.addEventListener("click", function() {
    viewerMuted = !viewerMuted;
    videoViewerMute.textContent = viewerMuted ? "🔇" : "🔊";
    videoViewerFeed.querySelectorAll("video").forEach(function(v) { v.muted = viewerMuted; });
});

document.addEventListener("keydown", function(event) {

    if (videoViewer.hidden) return;

    if (event.key === "Escape") {
        if (!viewerDialog.hidden) {
            closeViewerDialog();
        } else if (!viewerMenu.hidden) {
            closeViewerMenu();
        } else {
            closeVideoViewer();
        }
        return;
    }

    if (!viewerDialog.hidden) return;

    if (event.key === "ArrowDown") {
        event.preventDefault();
        videoViewerFeed.scrollBy({ top: videoViewerFeed.clientHeight, behavior: "smooth" });
    } else if (event.key === "ArrowUp") {
        event.preventDefault();
        videoViewerFeed.scrollBy({ top: -videoViewerFeed.clientHeight, behavior: "smooth" });
    }
});