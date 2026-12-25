function addEmissionToggleToButtons() {
    const control = document.getElementById('emission-selector');
    if (!control) return;
    const update = () => {
        const scenario = control.querySelector('input:checked')?.value || 'rcp45';
        document.querySelectorAll('[data-scenario]').forEach(element => { element.hidden = element.dataset.scenario !== scenario; });
    };
    control.addEventListener('change', update);
    update();
}
