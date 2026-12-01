import React from 'react';
import { useTranslation } from 'react-i18next';

interface Review {
    id: string;
    name: string;
    text: string;
    rating: string;
    avatar: string;
}

export function Reviews(): JSX.Element {
    const { t } = useTranslation();

    const reviews: Review[] = [
        {
            id: 'review1',
            name: t('reviews.items.review1.name'),
            text: t('reviews.items.review1.text'),
            rating: t('reviews.items.review1.rating'),
            avatar: t('reviews.items.review1.name').charAt(0).toUpperCase(),
        },
        {
            id: 'review2',
            name: t('reviews.items.review2.name'),
            text: t('reviews.items.review2.text'),
            rating: t('reviews.items.review2.rating'),
            avatar: t('reviews.items.review2.name').charAt(0).toUpperCase(),
        },
        {
            id: 'review3',
            name: t('reviews.items.review3.name'),
            text: t('reviews.items.review3.text'),
            rating: t('reviews.items.review3.rating'),
            avatar: t('reviews.items.review3.name').charAt(0).toUpperCase(),
        },
    ];

    const renderStars = (rating: string): string => {
        const stars = parseFloat(rating);
        const fullStars = Math.floor(stars);
        const hasHalfStar = stars % 1 !== 0;
        return '⭐'.repeat(fullStars) + (hasHalfStar ? '⭐' : '');
    };

    return (
        <section className="section">
            <div className="section-header">
                <h2>{t('reviews.title')}</h2>
                <p className="muted">{t('reviews.subtitle')}</p>
            </div>
            <div className="reviews-grid">
                {reviews.map((review) => (
                    <div key={review.id} className="review-card">
                        <div className="review-header">
                            <div className="review-avatar">{review.avatar}</div>
                            <div className="review-info">
                                <div className="review-name">{review.name}</div>
                                <div className="review-verified">✓ {t('reviews.verified')}</div>
                            </div>
                        </div>
                        <div className="review-rating">{renderStars(review.rating)}</div>
                        <div className="review-text">{review.text}</div>
                    </div>
                ))}
            </div>
        </section>
    );
}
