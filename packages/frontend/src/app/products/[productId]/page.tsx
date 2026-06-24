import { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';

const API_INTERNAL = process.env.API_URL_INTERNAL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface ProductPageData {
  product: {
    _id: string;
    name: string;
    description: string;
    price: number;
    currency: string;
    compareAtPrice?: number;
    images: string[];
    category?: string;
    tags?: string[];
    status: string;
    userId: { username: string; profile: { displayName: string; avatar?: string } };
  };
  page: {
    body: string;
    specs: Array<{ key: string; value: string }>;
    faqs: Array<{ question: string; answer: string }>;
    images: string[];
    seo: { title?: string; description?: string };
    status: string;
  } | null;
  relatedContent: Array<{
    _id: string;
    type: string;
    title: string;
    media: { thumbnail: string };
    analytics: { views: number };
    userId: { username: string };
  }>;
}

async function getProductPage(productId: string): Promise<ProductPageData | null> {
  try {
    const res = await fetch(`${API_INTERNAL}/products/${productId}/page`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ productId: string }> }): Promise<Metadata> {
  const { productId } = await params;
  const data = await getProductPage(productId);
  if (!data) return { title: 'محصول یافت نشد' };
  const title = data.page?.seo?.title || data.product.name;
  const description = data.page?.seo?.description || data.product.description;
  return {
    title: `${title} | پاساژ`,
    description,
    openGraph: {
      title,
      description,
      images: data.product.images[0] ? [{ url: data.product.images[0] }] : [],
    },
  };
}

export default async function ProductDetailPage({ params }: { params: Promise<{ productId: string }> }) {
  const { productId } = await params;
  const data = await getProductPage(productId);
  if (!data) notFound();

  const { product, page, relatedContent } = data;
  const seller = product.userId;

  return (
    <div className="min-h-screen bg-white dark:bg-gray-950" dir="rtl">
      {/* Navbar */}
      <header className="sticky top-0 z-40 bg-white/90 dark:bg-gray-950/90 backdrop-blur-xl border-b border-gray-100 dark:border-gray-800 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex items-center justify-between h-14">
          <Link href="/" className="text-lg font-black text-gray-900 dark:text-white font-iransans">پاساژ</Link>
          <Link href={`/${seller?.username}`} className="text-sm text-blue-600 dark:text-blue-400 font-vazir hover:underline">
            فروشگاه {seller?.profile?.displayName || seller?.username}
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {/* Product hero */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
          {/* Images */}
          <div className="space-y-3">
            <div className="relative aspect-square rounded-2xl overflow-hidden bg-gray-100 dark:bg-gray-900">
              <Image
                src={product.images[0] || '/icons/icon-192x192.png'}
                alt={product.name}
                fill
                className="object-cover"
                priority
                sizes="(max-width: 768px) 100vw, 50vw"
              />
            </div>
            {product.images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {product.images.slice(1, 5).map((img, i) => (
                  <div key={i} className="relative w-16 h-16 flex-shrink-0 rounded-xl overflow-hidden bg-gray-100 dark:bg-gray-900">
                    <Image src={img} alt={`${product.name} ${i + 2}`} fill className="object-cover" sizes="64px" />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Info */}
          <div className="flex flex-col">
            {/* Seller */}
            <Link href={`/${seller?.username}`} className="flex items-center gap-2 mb-4 group">
              <div className="relative w-8 h-8 rounded-full overflow-hidden bg-gray-200 dark:bg-gray-800">
                {seller?.profile?.avatar && (
                  <Image src={seller.profile.avatar} alt={seller.username} fill className="object-cover" sizes="32px" />
                )}
              </div>
              <span className="text-sm text-gray-600 dark:text-gray-400 font-vazir group-hover:text-blue-600 transition-colors">
                {seller?.profile?.displayName || seller?.username}
              </span>
            </Link>

            {product.category && (
              <span className="text-xs text-blue-600 dark:text-blue-400 font-vazir mb-2">{product.category}</span>
            )}

            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white font-iransans mb-3">
              {product.name}
            </h1>

            <p className="text-gray-600 dark:text-gray-400 font-vazir text-sm leading-relaxed mb-6">
              {product.description}
            </p>

            {/* Price */}
            <div className="mb-6">
              {product.compareAtPrice && product.compareAtPrice > product.price && (
                <p className="text-sm text-gray-400 line-through font-vazir mb-1">
                  {product.compareAtPrice.toLocaleString('fa-IR')} {product.currency === 'IRR' ? 'ریال' : '$'}
                </p>
              )}
              <p className="text-3xl font-black text-blue-600 dark:text-blue-400 font-iransans">
                {product.price.toLocaleString('fa-IR')}
                <span className="text-base font-normal text-gray-500 me-1">
                  {product.currency === 'IRR' ? 'ریال' : '$'}
                </span>
              </p>
            </div>

            {/* Tags */}
            {product.tags && product.tags.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-6">
                {product.tags.map(tag => (
                  <span key={tag} className="px-3 py-1 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 rounded-full text-xs font-vazir">
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {/* CTA */}
            <Link
              href={`/${seller?.username}`}
              className="w-full sm:w-auto text-center bg-blue-600 hover:bg-blue-700 text-white px-8 py-3.5 rounded-2xl font-iransans font-bold text-base transition-colors"
            >
              مشاهده فروشگاه
            </Link>
          </div>
        </div>

        {/* Product page body (if exists and published) */}
        {page && page.status === 'published' && (
          <>
            {/* Rich body */}
            {page.body && (
              <section className="mb-10">
                <h2 className="text-xl font-black text-gray-900 dark:text-white font-iransans mb-4">توضیحات کامل</h2>
                <div
                  className="prose prose-sm dark:prose-invert max-w-none font-vazir text-gray-700 dark:text-gray-300 leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: page.body.replace(/\n/g, '<br/>') }}
                />
              </section>
            )}

            {/* Extra images */}
            {page.images && page.images.length > 0 && (
              <section className="mb-10">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {page.images.map((img, i) => (
                    <div key={i} className="relative aspect-square rounded-xl overflow-hidden bg-gray-100 dark:bg-gray-900">
                      <Image src={img} alt={`تصویر ${i + 1}`} fill className="object-cover" sizes="(max-width: 640px) 50vw, 33vw" />
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Specs */}
            {page.specs && page.specs.length > 0 && (
              <section className="mb-10">
                <h2 className="text-xl font-black text-gray-900 dark:text-white font-iransans mb-4">مشخصات فنی</h2>
                <div className="border border-gray-200 dark:border-gray-800 rounded-2xl overflow-hidden">
                  {page.specs.map((spec, i) => (
                    <div key={i} className={`flex items-center gap-4 px-5 py-3 ${i % 2 === 0 ? 'bg-gray-50 dark:bg-gray-900/50' : 'bg-white dark:bg-gray-950'}`}>
                      <span className="text-sm font-bold text-gray-700 dark:text-gray-300 font-iransans w-1/3">{spec.key}</span>
                      <span className="text-sm text-gray-600 dark:text-gray-400 font-vazir">{spec.value}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* FAQs */}
            {page.faqs && page.faqs.length > 0 && (
              <section className="mb-10">
                <h2 className="text-xl font-black text-gray-900 dark:text-white font-iransans mb-4">سوالات متداول</h2>
                <div className="space-y-3">
                  {page.faqs.map((faq, i) => (
                    <details key={i} className="border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden group">
                      <summary className="flex items-center justify-between px-5 py-4 cursor-pointer font-iransans font-bold text-gray-900 dark:text-white text-sm hover:bg-gray-50 dark:hover:bg-gray-900/50 transition-colors">
                        {faq.question}
                        <svg className="w-4 h-4 text-gray-400 group-open:rotate-180 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </summary>
                      <div className="px-5 pb-4 text-sm text-gray-600 dark:text-gray-400 font-vazir leading-relaxed">
                        {faq.answer}
                      </div>
                    </details>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {/* Related content */}
        {relatedContent && relatedContent.length > 0 && (
          <section>
            <h2 className="text-xl font-black text-gray-900 dark:text-white font-iransans mb-4">
              محتوای مرتبط با این محصول
            </h2>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-1 sm:gap-2">
              {relatedContent.map((item, i) => (
                <Link
                  key={item._id}
                  href={`/${item.userId?.username}`}
                  className="relative aspect-square rounded-xl overflow-hidden bg-gray-100 dark:bg-gray-900 group"
                >
                  <Image
                    src={item.media?.thumbnail || '/icons/icon-192x192.png'}
                    alt={item.title}
                    fill
                    className="object-cover group-hover:scale-105 transition-transform duration-200"
                    sizes="(max-width: 640px) 33vw, 16vw"
                    loading={i < 6 ? 'eager' : 'lazy'}
                  />
                  {item.type === 'video' && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-8 h-8 bg-black/50 rounded-full flex items-center justify-center">
                        <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M8 5v14l11-7z" />
                        </svg>
                      </div>
                    </div>
                  )}
                  <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/60 to-transparent p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <p className="text-white text-[10px] font-vazir truncate">{item.analytics?.views?.toLocaleString('fa-IR')} بازدید</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export const revalidate = 60;
