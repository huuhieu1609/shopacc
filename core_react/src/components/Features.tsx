import React from 'react';
import { useTranslation } from 'react-i18next';

export function Features(): JSX.Element {
    const { t } = useTranslation();

    const features = [
        {
            id: 1,
            icon: '🚚',
            title: t('features.items.shipping.title'),
            description: t('features.items.shipping.description'),
        },
        {
            id: 2,
            icon: '💯',
            title: t('features.items.authentic.title'),
            description: t('features.items.authentic.description'),
        },
        {
            id: 3,
            icon: '🔄',
            title: t('features.items.return.title'),
            description: t('features.items.return.description'),
        },
        {
            id: 4,
            icon: '🎁',
            title: t('features.items.warranty.title'),
            description: t('features.items.warranty.description'),
        },
    ];

    return (
        <section className="section features-section">
            <div className="features-grid">
                {features.map((feature) => (
                    <div key={feature.id} className="feature-card">
                        <div className="feature-icon">{feature.icon}</div>
                        <div className="feature-content">
                            <h3 className="feature-title">{feature.title}</h3>
                            <p className="feature-description">{feature.description}</p>
                        </div>
                    </div>
                ))}
            </div>
        </section>
    );
}
