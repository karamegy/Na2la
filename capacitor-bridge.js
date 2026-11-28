// capacitor-bridge.js - الجسر البرمجي المتكامل لمميزات Capacitor Native والويب
const CapacitorNative = {
    _initialized: false,

    isNative: () => typeof window.Capacitor !== 'undefined' && Boolean(window.Capacitor.isNativePlatform?.()),

    async init() {
        if (this._initialized || !this.isNative()) return;
        this._initialized = true;

        const plugins = window.Capacitor?.Plugins || {};
        const { App, StatusBar, SplashScreen } = plugins;

        // 1. ضبط شريط الحالة (Status Bar) ليتطابق مع هوية التطبيق
        if (StatusBar) {
            try {
                await StatusBar.setBackgroundColor({ color: '#0f172a' });
                await StatusBar.setStyle({ style: 'DARK' });
            } catch (e) { console.warn('StatusBar error:', e); }
        }

        // 2. إخفاء شاشة البداية بسلاسة
        if (SplashScreen) {
            try { await SplashScreen.hide(); } catch (e) {}
        }

        // 3. معالجة زر الرجوع الفعلي في هواتف أندرويد
        if (App) {
            App.addListener('backButton', ({ canGoBack }) => {
                // إغلاق القائمة الجانبية أولاً إن وجدت
                const sidebar = document.getElementById('sidebar-menu');
                if (sidebar && sidebar.classList.contains('open')) {
                    if (typeof window.toggleSidebar === 'function') {
                        window.toggleSidebar();
                    } else {
                        sidebar.classList.remove('open');
                        const overlay = document.getElementById('sidebar-overlay');
                        if (overlay) overlay.classList.remove('active');
                    }
                    return;
                }

                // إغلاق أي نافذة منبثقة مفتوحة
                const openModals = document.querySelectorAll('.custom-modal, #visitor-booking-container, #driver-register-container, #qr-modal, #mediaViewerModal');
                for (const m of openModals) {
                    const computedDisplay = window.getComputedStyle(m).display;
                    if (m.style.display === 'flex' || m.style.display === 'block' || m.classList.contains('active') || computedDisplay !== 'none') {
                        m.style.display = 'none';
                        m.classList.remove('active');
                        return;
                    }
                }

                // الرجوع للخلف أو تأكيد الخروج من التطبيق
                if (canGoBack) {
                    window.history.back();
                } else if (confirm('هل تريد الخروج من تطبيق أسطورة الطريق؟')) {
                    App.exitApp();
                }
            });
        }
    },

    // مزامنة لون شريط الحالة العلوي مع ثيمات التطبيق
    async updateStatusBarTheme(theme) {
        if (!this.isNative()) return;
        const StatusBar = window.Capacitor?.Plugins?.StatusBar;
        if (!StatusBar) return;
        try {
            if (theme === 'light-pure' || theme === 'light') {
                await StatusBar.setBackgroundColor({ color: '#f8fafc' });
                await StatusBar.setStyle({ style: 'LIGHT' });
            } else if (theme === 'dark-pure') {
                await StatusBar.setBackgroundColor({ color: '#000000' });
                await StatusBar.setStyle({ style: 'DARK' });
            } else {
                await StatusBar.setBackgroundColor({ color: '#0f172a' });
                await StatusBar.setStyle({ style: 'DARK' });
            }
        } catch (e) {}
    },

    // اهتزاز خفيف عند النقر أو حفظ العمليات (مع بديل المتصفح)
    async vibrate(style = 'MEDIUM') {
        if (this.isNative() && window.Capacitor?.Plugins?.Haptics) {
            try {
                await window.Capacitor.Plugins.Haptics.impact({ style });
                return;
            } catch (e) {}
        }
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            navigator.vibrate(style === 'HEAVY' ? 90 : 45);
        }
    },

    // مشاركة أصلية للفواتير والتقارير عبر قائمة مشاركة الأندرويد أو Web Share API
    async shareText(title, text, url = '') {
        if (this.isNative() && window.Capacitor?.Plugins?.Share) {
            try {
                const payload = { title, text, dialogTitle: 'مشاركة عبر' };
                if (url) payload.url = url;
                await window.Capacitor.Plugins.Share.share(payload);
                return true;
            } catch (e) { console.warn('Native share canceled:', e); }
        }
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
            try {
                const webPayload = { title, text };
                if (url) webPayload.url = url;
                await navigator.share(webPayload);
                return true;
            } catch (e) {}
        }
        return false;
    },

    // جلب إحداثيات GPS الأصلية بدقة عالية (مع دعم Android 12+ وبديل المتصفح)
    async getNativeGPS() {
        if (this.isNative() && window.Capacitor?.Plugins?.Geolocation) {
            try {
                const Geolocation = window.Capacitor.Plugins.Geolocation;
                const perm = await Geolocation.requestPermissions();
                if (perm.location === 'granted' || perm.coarseLocation === 'granted') {
                    const pos = await Geolocation.getCurrentPosition({
                        enableHighAccuracy: true,
                        timeout: 10000,
                        maximumAge: 5000
                    });
                    return `${pos.coords.latitude},${pos.coords.longitude}`;
                }
            } catch (e) { console.warn('Native GPS fallback to web:', e); }
        }

        if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
            return new Promise((resolve) => {
                navigator.geolocation.getCurrentPosition(
                    (pos) => resolve(`${pos.coords.latitude},${pos.coords.longitude}`),
                    () => resolve(null),
                    { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 }
                );
            });
        }

        return null;
    }
};

window.CapacitorNative = CapacitorNative;
document.addEventListener('DOMContentLoaded', () => CapacitorNative.init());
