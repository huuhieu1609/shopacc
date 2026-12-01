import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

export function Newsletter(): JSX.Element {
    const { t } = useTranslation();
    const [email, setEmail] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        // Handle newsletter subscription
        console.log('Subscribe:', email);
        setEmail('');
    };

    return (
        <section className="section newsletter-section">
            <div className="newsletter-content">
                <div className="newsletter-text">
                    <h2>{t('newsletter.title')}</h2>
                    <p>{t('newsletter.subtitle')}</p>
                </div>
                <form className="newsletter-form" onSubmit={handleSubmit}>
                    <input
                        type="email"
                        placeholder={t('newsletter.placeholder')}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                    />
                    <button type="submit" className="btn-primary">
                        {t('newsletter.subscribe')}
                    </button>
                </form>
            </div>
        </section>
    );
}
