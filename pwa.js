(function() {
    const installButton = document.getElementById("install-app");
    const notificationButton = document.getElementById("enable-notifications");
    const downloadButton = document.querySelector(".download-app-link");
    let installPrompt = null;
    const isNativeApp = /CreatorEarnNativeAndroid/.test(navigator.userAgent);

    if (isNativeApp) {
        installButton.hidden = true;
        notificationButton.hidden = true;
        if (downloadButton) downloadButton.hidden = true;
        return;
    }

    function isInstalled() {
        return window.matchMedia("(display-mode: standalone)").matches ||
            window.navigator.standalone === true;
    }

    if ("serviceWorker" in navigator && window.location.protocol !== "file:") {
        window.addEventListener("load", function() {
            navigator.serviceWorker.register("./sw.js").catch(function(error) {
                console.error("Service worker registration failed:", error);
            });
        });
    }

    if (isInstalled()) {
        installButton.hidden = true;
    }

    window.addEventListener("beforeinstallprompt", function(event) {
        event.preventDefault();
        installPrompt = event;
    });

    window.addEventListener("appinstalled", function() {
        installPrompt = null;
        installButton.hidden = true;
    });

    installButton.addEventListener("click", async function() {
        if (installPrompt) {
            const prompt = installPrompt;
            installPrompt = null;
            await prompt.prompt();
            await prompt.userChoice;
            return;
        }

        if (/iPad|iPhone|iPod/.test(navigator.userAgent)) {
            alert("In Safari, tap Share, then choose Add to Home Screen.");
            return;
        }

        alert("Open your browser menu and choose Install app or Add to Home screen.");
    });

    if (!("Notification" in window) || !("serviceWorker" in navigator)) {
        notificationButton.hidden = true;
        return;
    }

    function updateNotificationButton() {
        if (Notification.permission === "granted") {
            notificationButton.textContent = "Notifications on";
            notificationButton.disabled = true;
        } else if (Notification.permission === "denied") {
            notificationButton.textContent = "Notifications blocked";
            notificationButton.disabled = true;
        } else {
            notificationButton.textContent = "Enable notifications";
            notificationButton.disabled = false;
        }
    }

    updateNotificationButton();

    notificationButton.addEventListener("click", async function() {
        const permission = await Notification.requestPermission();

        if (permission === "granted") {
            const registration = await navigator.serviceWorker.ready;
            await registration.showNotification("CreatorEarn notifications enabled", {
                body: "You will receive CreatorEarn app notifications.",
                icon: "./icon-192.png",
                badge: "./icon-192.png",
                tag: "creatorearn-welcome"
            });
        }

        updateNotificationButton();
    });
})();