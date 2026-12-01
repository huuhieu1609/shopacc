import React from 'react';
import { useTranslation } from 'react-i18next';

interface Category {
    id: string;
    name: string;
    icon: string;
    count: number;
}

export function Categories(): JSX.Element {
    const { t } = useTranslation();

    const categories: Category[] = [
        { id: 'smartphones', name: t('categories.items.smartphones'), icon: '📱', count: 1250 },
        { id: 'laptops', name: t('categories.items.laptops'), icon: '💻', count: 890 },
        { id: 'tablets', name: t('categories.items.tablets'), icon: '📲', count: 456 },
        { id: 'headphones', name: t('categories.items.headphones'), icon: '🎧', count: 2340 },
        { id: 'cameras', name: t('categories.items.cameras'), icon: '📷', count: 678 },
        { id: 'smartwatches', name: t('categories.items.smartwatches'), icon: '⌚', count: 1120 },
    ];

    return (
        <section className="section">
            <div className="section-header">
                <h2>{t('categories.title')}</h2>
                <p className="muted">{t('categories.subtitle')}</p>
            </div>
            <div className="grid grid-categories">
                {categories.map((category) => (
                    <div key={category.id} className="category-card">
                        <div className="category-icon">{category.icon}</div>
                        <div className="category-name">{category.name}</div>
                        <div className="category-count">
                            {t('categories.count', { count: category.count })}
                        </div>
                    </div>
                ))}
            </div>
        </section>
    );
}
