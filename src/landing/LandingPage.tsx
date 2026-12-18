import { useState } from 'react';
import { AboutFeaturesSection } from './components/AboutFeaturesSection';
import { ActionModals, ModalState } from './components/ActionModals';
import { FaqSection } from './components/FaqSection';
import { FinalCtaBanner } from './components/FinalCtaBanner';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { HowItWorksSection } from './components/HowItWorksSection';
import { Navbar } from './components/Navbar';
import { PricingSection } from './components/PricingSection';
import { ProblemSolutionSection } from './components/ProblemSolutionSection';
import { SocialProofBar } from './components/SocialProofBar';
import { TestimonialsSection } from './components/TestimonialsSection';
import { PricingTier } from './data/landingData';

export interface LandingPageProps {
  isAuthenticated?: boolean;
  onEnterApp: (initialAuthMode: 'login' | 'register', selectedPlanName?: string) => void;
}

export function LandingPage({ isAuthenticated = false, onEnterApp }: LandingPageProps) {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('yearly');
  const [modal, setModal] = useState<ModalState>({ type: 'closed' });
  const [highlightDemo, setHighlightDemo] = useState(false);

  const handleOpenDemo = () => {
    setHighlightDemo(true);
    setModal({ type: 'demo' });
    window.setTimeout(() => setHighlightDemo(false), 2400);
  };

  const handleSelectPlan = (tier: PricingTier) => {
    if (tier.variant === 'enterprise') {
      setModal({ type: 'contact', billingCycle });
      return;
    }
    onEnterApp('register', tier.name);
  };

  return (
    <div className="landing-root min-h-screen flex flex-col bg-blue-mesh text-[#0F172A]">
      {/* 1. Sticky Navbar */}
      <Navbar
        isAuthenticated={isAuthenticated}
        onOpenLogin={() => onEnterApp('login')}
        onOpenTrial={() => onEnterApp('register')}
      />

      <main className="flex-1">
        {/* 2. Hero Section */}
        <HeroSection
          onStartTrial={() => onEnterApp('register')}
          onOpenDemo={handleOpenDemo}
          highlightDemo={highlightDemo}
        />

        {/* 3. Social Proof Bar */}
        <SocialProofBar />

        {/* 4. Problem vs. Solution */}
        <ProblemSolutionSection />

        {/* 5. About & Core Features */}
        <AboutFeaturesSection />

        {/* 6. How It Works */}
        <HowItWorksSection />

        {/* 7. Package / Pricing */}
        <PricingSection
          billingCycle={billingCycle}
          onBillingCycleChange={setBillingCycle}
          onSelectPlan={handleSelectPlan}
        />

        {/* 8. Testimonials */}
        <TestimonialsSection />

        {/* 9. FAQ */}
        <FaqSection />

        {/* 10. Final CTA Banner */}
        <FinalCtaBanner onCreateAccount={() => onEnterApp('register')} />
      </main>

      {/* 11. Footer with Giant Edge-to-Edge Typography */}
      <Footer
        onOpenInfo={(topic) => setModal({ type: 'info', topic })}
        onOpenContact={() => setModal({ type: 'contact', billingCycle })}
      />

      {/* Interactive Modals (Demo, Enterprise Contact, Info Topics) */}
      <ActionModals
        modal={modal}
        onClose={() => setModal({ type: 'closed' })}
        onSwitchToTrial={() => {
          setModal({ type: 'closed' });
          onEnterApp('register');
        }}
      />
    </div>
  );
}
