const SAVE_KEY = "abyss-progress-v1";

export function loadProgress() {
    try {
        const data = JSON.parse(
            localStorage.getItem(SAVE_KEY)
        );

        if (data && Number.isInteger(data.unlocked)) {
            return {
                unlocked: Math.max(0, Math.min(4, data.unlocked)),
                completed: data.completed === true
            };
        }
    } catch (error) {
        console.warn("Progress could not be loaded.");
    }

    return {
        unlocked: 0,
        completed: false
    };
}

export function saveProgress(level, completed = false) {
    const previous = loadProgress();

    const progress = {
        unlocked: Math.min(4, Math.max(previous.unlocked, level)),
        completed: previous.completed || completed
    };

    try {
        localStorage.setItem(
            SAVE_KEY,
            JSON.stringify(progress)
        );
    } catch (error) {
        console.warn("Progress could not be saved.");
    }
}

export function resetProgress() {
    try {
        localStorage.removeItem(SAVE_KEY);
    } catch (error) {
        console.warn("Progress could not be reset.");
    }
}