if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
}
window.addEventListener('beforeinstallprompt', event => {
    const button = document.getElementById('install');
    if (!button) return;
    event.preventDefault();
    button.hidden = false;
    button.onclick = async () => {
        await event.prompt();
        button.hidden = true;
    };
});
