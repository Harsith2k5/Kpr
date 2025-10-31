import { Zap, Gauge, Shield, Network } from 'lucide-react';
import { Button } from './ui/Button';

interface LandingPageProps {
  onGetStarted: () => void;
}

export function LandingPage({ onGetStarted }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(0,229,255,0.1),transparent_50%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(123,97,255,0.15),transparent_50%)]" />

      <div className="relative z-10">
        <nav className="px-6 py-6 flex items-center justify-between max-w-7xl mx-auto">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-lg flex items-center justify-center">
              <Zap className="w-6 h-6 text-white" />
            </div>
            <span className="text-2xl font-bold text-white">Zyntra</span>
          </div>
          <Button variant="ghost" size="sm" onClick={onGetStarted}>
            Sign In
          </Button>
        </nav>

        <main className="px-6 py-20 max-w-7xl mx-auto">
          <div className="text-center max-w-4xl mx-auto mb-20">
            <div className="inline-block mb-6">
              <span className="px-4 py-2 bg-cyan-500/10 border border-cyan-500/30 rounded-full text-cyan-400 text-sm font-medium">
                Next-Gen IoT Platform
              </span>
            </div>

            <h1 className="text-6xl md:text-7xl font-bold text-white mb-6 leading-tight">
              Connecting the Physical World{' '}
              <span className="bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
                Intelligently
              </span>
            </h1>

            <p className="text-xl text-gray-400 mb-10 leading-relaxed max-w-3xl mx-auto">
              Monitor, control, and analyze your IoT devices in real-time with advanced analytics
              and AI-powered insights. Transform your data into actionable intelligence.
            </p>

            <div className="flex gap-4 justify-center">
              <Button size="lg" onClick={onGetStarted}>
                Get Started
              </Button>
              <Button variant="ghost" size="lg">
                Learn More
              </Button>
            </div>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-20">
            {[
              {
                icon: Network,
                title: 'Real-Time Monitoring',
                description: 'Track all your devices and sensors in real-time with live data updates',
              },
              {
                icon: Gauge,
                title: 'Advanced Analytics',
                description: 'Powerful insights with customizable dashboards and reports',
              },
              {
                icon: Shield,
                title: 'Secure & Reliable',
                description: 'Enterprise-grade security with end-to-end encryption',
              },
              {
                icon: Zap,
                title: 'AI-Powered Chat',
                description: 'Interact with your devices using natural language',
              },
            ].map((feature, i) => (
              <div
                key={i}
                className="group bg-slate-900/50 backdrop-blur-lg border border-white/10 rounded-xl p-6 hover:border-cyan-500/50 hover:shadow-lg hover:shadow-cyan-500/20 transition-all duration-300"
              >
                <div className="w-12 h-12 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-lg flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <feature.icon className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">{feature.title}</h3>
                <p className="text-gray-400 text-sm leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>

          <div className="relative">
            <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/20 to-blue-500/20 rounded-3xl blur-3xl" />
            <div className="relative bg-slate-900/80 backdrop-blur-xl border border-white/10 rounded-2xl p-8 md:p-12">
              <div className="grid md:grid-cols-2 gap-8 items-center">
                <div>
                  <h2 className="text-3xl font-bold text-white mb-4">
                    Ready to Transform Your IoT Infrastructure?
                  </h2>
                  <p className="text-gray-400 mb-6">
                    Join thousands of developers and businesses already using Zyntra to power their IoT solutions.
                  </p>
                  <Button onClick={onGetStarted}>Start Building Today</Button>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  {[
                    { value: '10K+', label: 'Active Devices' },
                    { value: '99.9%', label: 'Uptime' },
                    { value: '500M+', label: 'Data Points' },
                    { value: '24/7', label: 'Support' },
                  ].map((stat, i) => (
                    <div key={i} className="bg-slate-950/50 rounded-xl p-6 text-center">
                      <div className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent mb-1">
                        {stat.value}
                      </div>
                      <div className="text-gray-400 text-sm">{stat.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </main>

        <footer className="px-6 py-8 border-t border-white/10 mt-20">
          <div className="max-w-7xl mx-auto text-center text-gray-500 text-sm">
            2025 Zyntra. Connecting the future.
          </div>
        </footer>
      </div>
    </div>
  );
}
