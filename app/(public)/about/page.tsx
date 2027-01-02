'use client'
import CookieSettingsLink from '@/components/CookieSettingsLink'
import { SiteLanguageLinks, useSite } from '@/lib/site/words'

import Link from 'next/link'
import Image from 'next/image'
import { ArrowLeft, Users, Globe, Target, Heart } from 'lucide-react'

export default function AboutPage() {
  const site = useSite('/about')
  const { w, to } = site
  return (
    <div className="min-h-screen bg-white">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-sm border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link href={to('/')} className="flex items-center gap-2">
              <Image 
                src="/get-autoura-logo.png" 
                alt="Autoura" 
                width={560} 
                height={219}
                className="h-9 w-auto max-w-none"
              />
            </Link>
            <Link 
              href={to('/')}
              className="flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              {w("Back to Home")}
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-16 bg-gradient-to-b from-gray-50 to-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-6">
            {w("About Autoura")}
          </h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            {w("We're on a mission to transform how travel businesses operate, making it easier for tour operators to focus on what they do best — creating unforgettable experiences.")}
          </p>
        </div>
      </section>

      {/* Story Section */}
      <section className="py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="prose prose-lg max-w-none">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">{w("Our Story")}</h2>
            <p className="text-gray-600 mb-6">
              {w("Autoura was born from firsthand experience in the travel industry. Our founders spent years running tour operations in Egypt, managing everything from WhatsApp inquiries to complex multi-day itineraries, supplier coordination, and client communications.")}
            </p>
            <p className="text-gray-600 mb-6">
              {w("We experienced the chaos of scattered spreadsheets, endless email threads, and the constant struggle to keep track of bookings, payments, and team assignments. We knew there had to be a better way.")}
            </p>
            <p className="text-gray-600 mb-6">
              {w("That's why we built Autoura — a comprehensive platform designed specifically for tour operators and travel agencies. We've combined modern technology with deep industry knowledge to create a solution that actually works for the way travel businesses operate.")}
            </p>
          </div>
        </div>
      </section>

      {/* Values Section */}
      <section className="py-16 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-gray-900 text-center mb-12">{w("Our Values")}</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="text-center p-6">
              <div className="w-14 h-14 bg-[#2d3b2d] rounded-xl flex items-center justify-center mx-auto mb-4">
                <Users className="w-7 h-7 text-white" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">{w("Customer First")}</h3>
              <p className="text-gray-600 text-sm">
                {w("Every feature we build starts with understanding our customers' real needs and challenges.")}
              </p>
            </div>
            <div className="text-center p-6">
              <div className="w-14 h-14 bg-[#2d3b2d] rounded-xl flex items-center justify-center mx-auto mb-4">
                <Globe className="w-7 h-7 text-white" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">{w("Global Perspective")}</h3>
              <p className="text-gray-600 text-sm">
                {w("We build for tour operators worldwide, supporting multiple languages and currencies.")}
              </p>
            </div>
            <div className="text-center p-6">
              <div className="w-14 h-14 bg-[#2d3b2d] rounded-xl flex items-center justify-center mx-auto mb-4">
                <Target className="w-7 h-7 text-white" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">{w("Simplicity")}</h3>
              <p className="text-gray-600 text-sm">
                {w("Complex problems deserve elegant solutions. We strive for simplicity in everything we do.")}
              </p>
            </div>
            <div className="text-center p-6">
              <div className="w-14 h-14 bg-[#2d3b2d] rounded-xl flex items-center justify-center mx-auto mb-4">
                <Heart className="w-7 h-7 text-white" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">{w("Passion for Travel")}</h3>
              <p className="text-gray-600 text-sm">
                {w("We love travel and believe in the power of exploration to transform lives.")}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Team Section */}
      <section className="py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">{w("Built by Travel Experts")}</h2>
          <p className="text-gray-600 mb-8">
            {w("Our team combines decades of experience in tour operations, travel technology, and software development. We understand the challenges you face because we've lived them.")}
          </p>
          <a
            href={to('/contact')}
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#2d3b2d] rounded-lg hover:bg-[#3d4b3d] transition-colors"
          >
            {w("Schedule a Demo")}
          </a>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 bg-[#2d3b2d]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
            <p className="text-gray-400 text-sm">{w('© {year} Autoura by Online Era. All rights reserved.', { year: new Date().getFullYear() })}</p>
            <div className="flex flex-wrap justify-center items-center gap-6">
              <Link href={to('/pricing')} className="text-gray-400 hover:text-white text-sm transition-colors">
                {w("Pricing")}
              </Link>
              <Link href={to('/privacy')} className="text-gray-400 hover:text-white text-sm transition-colors">
                {w("Privacy")}
              </Link>
              <CookieSettingsLink label={w('Cookie settings')} className="text-gray-400 hover:text-white text-sm transition-colors" />
              <Link href={to('/terms')} className="text-gray-400 hover:text-white text-sm transition-colors">
                {w("Terms")}
              </Link>
              <Link href={to('/contact')} className="text-gray-400 hover:text-white text-sm transition-colors">
                {w("Contact")}
              </Link>
              <Link href={to('/supplier-login')} className="text-gray-400 hover:text-white text-sm transition-colors">{w("Supplier sign-in")}</Link>
              <SiteLanguageLinks site={site} className="text-gray-400 hover:text-white text-sm transition-colors" />
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}