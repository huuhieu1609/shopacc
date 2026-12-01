import React from 'react';
import { useTranslation } from 'react-i18next';

export function Brands(): JSX.Element {
    const { t } = useTranslation();

    const brands = [
        { id: 1, name: 'Apple', logo: '🍎' },
        { id: 2, name: 'Samsung', logo: '📱' },
        { id: 3, name: 'Dell', logo: '💻' },
        { id: 4, name: 'Sony', logo: '🎧' },
        { id: 5, name: 'LG', logo: '📺' },
        { id: 6, name: 'HP', logo: '🖥️' },
        { id: 7, name: 'Asus', logo: '⚡' },
        { id: 8, name: 'Lenovo', logo: '🔧' },
    ];

    return (
        <section className="section brands-section">
            <div className="section-header">
                <h2>{t('brands.title')}</h2>
                <p className="muted">{t('brands.subtitle')}</p>
            </div>
            <div className="brands-grid">
                {brands.map((brand) => (
                    <div key={brand.id} className="brand-card">
                        <div className="brand-logo">{brand.logo}</div>
                        <div className="brand-name">{brand.name}</div>
                    </div>
                ))}
            </div>
        </section>
    );
}
