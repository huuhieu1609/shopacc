import React from 'react';
import { useTranslation } from 'react-i18next';

interface Product {
    id: string;
    name: string;
    price: string;
    oldPrice: string;
    rating: string;
    sold: string;
    image: string;
    discount: number;
}

export function Products(): JSX.Element {
    const { t } = useTranslation();

    const products: Product[] = [
        {
            id: 'phone1',
            name: t('products.items.phone1.name'),
            price: t('products.items.phone1.price'),
            oldPrice: t('products.items.phone1.oldPrice'),
            rating: t('products.items.phone1.rating'),
            sold: t('products.items.phone1.sold'),
            image: 'https://images.unsplash.com/photo-1696446702183-cbd80474cd3e?w=400&h=400&fit=crop',
            discount: 14,
        },
        {
            id: 'phone2',
            name: t('products.items.phone2.name'),
            price: t('products.items.phone2.price'),
            oldPrice: t('products.items.phone2.oldPrice'),
            rating: t('products.items.phone2.rating'),
            sold: t('products.items.phone2.sold'),
            image: 'https://images.unsplash.com/photo-1610945415295-d9bbf067e59c?w=400&h=400&fit=crop',
            discount: 15,
        },
        {
            id: 'laptop1',
            name: t('products.items.laptop1.name'),
            price: t('products.items.laptop1.price'),
            oldPrice: t('products.items.laptop1.oldPrice'),
            rating: t('products.items.laptop1.rating'),
            sold: t('products.items.laptop1.sold'),
            image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=400&h=400&fit=crop',
            discount: 11,
        },
        {
            id: 'laptop2',
            name: t('products.items.laptop2.name'),
            price: t('products.items.laptop2.price'),
            oldPrice: t('products.items.laptop2.oldPrice'),
            rating: t('products.items.laptop2.rating'),
            sold: t('products.items.laptop2.sold'),
            image: 'https://images.unsplash.com/photo-1593642632823-8f785ba67e45?w=400&h=400&fit=crop',
            discount: 14,
        },
        {
            id: 'tablet1',
            name: t('products.items.tablet1.name'),
            price: t('products.items.tablet1.price'),
            oldPrice: t('products.items.tablet1.oldPrice'),
            rating: t('products.items.tablet1.rating'),
            sold: t('products.items.tablet1.sold'),
            image: 'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?w=400&h=400&fit=crop',
            discount: 12,
        },
        {
            id: 'headphone1',
            name: t('products.items.headphone1.name'),
            price: t('products.items.headphone1.price'),
            oldPrice: t('products.items.headphone1.oldPrice'),
            rating: t('products.items.headphone1.rating'),
            sold: t('products.items.headphone1.sold'),
            image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&h=400&fit=crop',
            discount: 20,
        },
    ];

    const formatPrice = (price: string): string => {
        return new Intl.NumberFormat('vi-VN', {
            style: 'currency',
            currency: 'VND',
        }).format(parseInt(price));
    };

    const renderStars = (rating: string): string => {
        const stars = parseFloat(rating);
        const fullStars = Math.floor(stars);
        const hasHalfStar = stars % 1 !== 0;
        return '⭐'.repeat(fullStars) + (hasHalfStar ? '½' : '');
    };

    return (
        <section className="section">
            <div className="section-header">
                <h2>{t('products.title')}</h2>
                <p className="muted">{t('products.subtitle')}</p>
            </div>
            <div className="grid grid-products">
                {products.map((product) => (
                    <div key={product.id} className="product-card">
                        <div className="product-image">
                            <img src={product.image} alt={product.name} />
                            <div className="discount-badge">-{product.discount}%</div>
                        </div>
                        <div className="product-info">
                            <h3 className="product-name">{product.name}</h3>
                            <div className="product-price">
                                <span className="price-current">{formatPrice(product.price)}</span>
                                <span className="price-old">{formatPrice(product.oldPrice)}</span>
                            </div>
                            <div className="product-footer">
                                <div className="product-rating">
                                    <span className="stars">{renderStars(product.rating)}</span>
                                    <span>{product.rating}</span>
                                </div>
                                <div className="product-sold">
                                    {t('products.sold')}: {product.sold}
                                </div>
                            </div>
                            <button className="btn-cart">{t('products.addToCart')}</button>
                        </div>
                    </div>
                ))}
            </div>
        </section>
    );
}
