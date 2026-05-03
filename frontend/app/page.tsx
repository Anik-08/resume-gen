import Navbar from '@/components/Navbar';
import Hero from '@/components/Hero';
import Services from '@/components/Services';
import Footer from '@/components/Footer';

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#F3F3F3] text-black font-sans">
      <div className="max-w-6xl mx-auto px-4 space-y-20">
        <Navbar />
        <Hero />
        <Services />
      </div>
      <Footer />
    </main>
  );
}