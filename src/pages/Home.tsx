import { ArrowRight, Calendar, Radio, Play, BookOpen, Mic, Quote } from 'lucide-react';
import { Link } from 'react-router-dom';
import { RADIO_WINDOW_LABEL } from '../hooks/useRadioWindow';
import HeroCarousel from '../components/HeroCarousel';
import NewMemberForm from '../components/NewMemberForm';
import UpcomingLiveStreams from '../components/UpcomingLiveStreams';

const Home = () => {
  return (
    <div className="min-h-screen">
      <HeroCarousel />

      {/* ── Upcoming Live Broadcasts (auto-populated from admin scheduling) ── */}
      <UpcomingLiveStreams limit={3} variant="card" title="Upcoming Live Broadcasts" />

      {/* ── Quick Access ─────────────────────────────────────────────── */}
      <section className="py-20 bg-[#F8F7F4]">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <div className="inline-block w-10 h-0.5 bg-[#C9A84C] mb-5" />
            <h2 className="font-display text-4xl font-bold text-[#1A1A2E] mb-3">
              Discover <span className="text-[#C9A84C]">RuggedYouth</span>
            </h2>
            <p className="text-[#4A4A6A] max-w-xl mx-auto">
              Everything this community does, in one place.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { to: '/programs', icon: <Calendar className="w-6 h-6" />, title: 'Programs', desc: 'Weekly Bible study, fellowship and community programmes', color: '#3D1F6E' },
              { to: '/radio', icon: <Radio className="w-6 h-6" />, title: 'Radio Live', desc: `Morning Devotion, weekdays ${RADIO_WINDOW_LABEL}`, color: '#1A3C8C' },
              { to: '/podcast', icon: <Mic className="w-6 h-6" />, title: 'Podcast', desc: 'The P.O.Dcast — longer conversations, on your own time', color: '#6B3FA0' },
              { to: '/testimonies', icon: <Quote className="w-6 h-6" />, title: 'Testimonies', desc: 'What God has done, in the words of this community', color: '#1A1A2E' },
              { to: '/media', icon: <Play className="w-6 h-6" />, title: 'Media', desc: 'Videos and social posts, gathered in one place', color: '#4A4A6A' },
              { to: '/blog', icon: <BookOpen className="w-6 h-6" />, title: 'Blog', desc: 'Read, comment and share the latest writing', color: '#C9A84C' },
            ].map((card) => (
              <Link key={card.to} to={card.to}
                className="group bg-white rounded-xl p-7 border border-[#EEEAE4] hover:border-[#C9A84C]/40 hover:shadow-lg hover:shadow-[#C9A84C]/8 hover:-translate-y-1 transition-all duration-300">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center text-white mb-5 transition-transform group-hover:scale-105"
                  style={{background:`linear-gradient(135deg, ${card.color}, ${card.color}cc)`}}>
                  {card.icon}
                </div>
                <h3 className="font-display text-lg font-semibold text-[#1A1A2E] mb-2">{card.title}</h3>
                <p className="text-sm text-[#4A4A6A] leading-relaxed mb-4">{card.desc}</p>
                <span className="text-xs font-semibold text-[#C9A84C] flex items-center gap-1 group-hover:gap-2 transition-all">
                  Open <ArrowRight className="w-3 h-3" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── Mission Statement ─────────────────────────────────────────── */}
      <section className="py-20 bg-white">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-3xl text-center">
          <div className="inline-block w-10 h-0.5 bg-[#C9A84C] mb-5" />
          <blockquote className="font-display text-2xl sm:text-3xl text-[#1A1A2E] leading-relaxed font-normal italic mb-6">
            "To draw the heart of every individual to the old Rugged Cross, make them active and established in Christ and Career, show Love, make peace, and make it to Heaven."
          </blockquote>
          <p className="text-sm text-[#C9A84C] font-semibold uppercase tracking-wider">— RuggedYouth Mission</p>
          <p className="text-xs text-[#4A4A6A] mt-2">Hebrews 12:2 · Col. 3:23–24 · Joshua 1:8 · Matt. 5:9 · John 14:3</p>
        </div>
      </section>

      {/* ── New Member Form ───────────────────────────────────────────── */}
      <NewMemberForm />
    </div>
  );
};

export default Home;
