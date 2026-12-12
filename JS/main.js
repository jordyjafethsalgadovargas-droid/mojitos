document.addEventListener('DOMContentLoaded', () => {
    const mainNav = document.getElementById('mainNav');
    const menuToggle = document.getElementById('menuToggle');
    const navLinks = document.getElementById('navLinks');

    // Abrir y cerrar menú en dispositivos móviles
    menuToggle.addEventListener('click', () => {
        navLinks.classList.toggle('open');
    });

    // Cerrar menú automáticamente al tocar un enlace en móvil
    navLinks.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => {
            navLinks.classList.remove('open');
        });
    });

    // Cambiar estilo de la barra superior al hacer scroll
    const handleScroll = () => {
        if (window.scrollY > 60) {
            mainNav.classList.add('scrolled');
        } else {
            mainNav.classList.remove('scrolled');
        }
    };

    window.addEventListener('scroll', handleScroll);
    handleScroll();
});