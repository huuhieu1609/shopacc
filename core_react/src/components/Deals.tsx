import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

interface Deal {
    id: number;
    title: string;
    discount: string;
    endTime: string;
    image: string;
}

export function Deals(): JSX.Element {
    const { t } = useTranslation();
    const [currentTime, setCurrentTime] = useState(new Date());

    const deals: Deal[] = [
        {
            id: 1,
            title: t('deals.items.deal1.title'),
            discount: '50%',
            endTime: '23:59:45',
            image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=300&h=300&fit=crop',
        },
        {
            id: 2,
            title: t('deals.items.deal2.title'),
            discount: '40%',
            endTime: '12:30:20',
            image: 'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=300&h=300&fit=crop',
        },
        {
            id: 3,
            title: t('deals.items.deal3.title'),
            discount: '35%',
            endTime: '18:45:10',
            image: 'https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=300&h=300&fit=crop',
        },
        {
            id: 4,
            title: t('deals.items.deal4.title'),
            discount: '45%',
            endTime: '20:15:30',
            image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=300&h=300&fit=crop',
        },
    ];

    // Update current time every second
    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentTime(new Date());
        }, 1000);

        return () => clearInterval(timer);
    }, []);

    // Calculate countdown time
    const calculateCountdown = (endTime: string): string => {
        const [hours, minutes, seconds] = endTime.split(':').map(Number);

        // Create target time for today
        const now = new Date();
        const target = new Date();
        target.setHours(hours, minutes, seconds, 0);

        // If target time has passed today, set it for tomorrow
        if (target < now) {
            target.setDate(target.getDate() + 1);
        }

        // Calculate difference in seconds
        const diff = Math.floor((target.getTime() - now.getTime()) / 1000);

        if (diff <= 0) {
            return '00:00:00';
        }

        const h = Math.floor(diff / 3600);
        const m = Math.floor((diff % 3600) / 60);
        const s = diff % 60;

        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    };

    return (
        <section className="section deals-section">
            <div className="section-header">
                <h2>⚡ {t('deals.title')}</h2>
                <p className="muted">{t('deals.subtitle')}</p>
            </div>
            <div className="deals-grid">
                {deals.map((deal) => (
                    <div key={deal.id} className="deal-card">
                        <div className="deal-badge">-{deal.discount}</div>
                        <div className="deal-image">
                            <img src={deal.image} alt={deal.title} />
                        </div>
                        <div className="deal-info">
                            <h3 className="deal-title">{deal.title}</h3>
                            <div className="deal-timer">
                                <span className="timer-icon">⏰</span>
                                <span className="timer-text">{calculateCountdown(deal.endTime)}</span>
                            </div>
                            <button className="btn-deal">{t('deals.grabNow')}</button>
                        </div>
                    </div>
                ))}
            </div>
        </section>
    );
}
