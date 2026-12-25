function showLocationMap(id, lat, lon) {
    const container = document.getElementById(id);
    if (!container || typeof L === 'undefined') return;
    const coords = [Number(lat), Number(lon)];
    if (!coords.every(Number.isFinite)) return;
    try {
        const map = L.map(id, { scrollWheelZoom: false, zoom: 15, center: coords });
        const tiles = L.tileLayer('https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { attribution: 'Tiles © Esri and contributors', maxZoom: 19 });
        tiles.addTo(map);
        L.marker(coords, { icon: L.icon({ iconUrl: '/images/marker-icon-red.png', iconSize: [25, 41], iconAnchor: [12, 41] }) }).addTo(map);
    } catch { /* Coordinates remain available in the report. */ }
}
