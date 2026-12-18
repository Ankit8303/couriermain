interface SplashScreenProps {
    fadeOut: boolean
  }
  
  const SplashScreen = ({ fadeOut }: SplashScreenProps) => {
    return (
      <div
        className={`relative h-screen w-screen bg-white flex flex-col items-center overflow-hidden transition-opacity duration-500 ease-in-out ${
          fadeOut ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {/* Centered Logo and Tagline */}
        <div className="flex flex-col items-center justify-center h-full px-4 text-center">
          <div className="flex-1 flex flex-col items-center justify-center">
            <div className="animate-scale-fade-in flex flex-col items-center mb-3">
              <svg
                className="w-20 h-20 sm:w-24 sm:h-24 mb-4 shadow-md rounded-2xl"
                viewBox="0 0 64 64"
                fill="none"
                aria-label="RelayAPI Logo"
              >
                <rect width="64" height="64" rx="14" fill="#ed1c24" />
                <path
                  d="M35 12L17 35h13l-3 17 20-23H34l1-17z"
                  fill="#ffffff"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </svg>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900">
                Relay<span className="text-[#ed1c24]">API</span>
              </h1>
            </div>
            <p className="text-base sm:text-lg font-medium text-[#ed1c24] opacity-0 animate-fade-in-up delay-300">
              API Client
            </p>
          </div>
  
          {/* Loading Dots */}
          <div className="absolute bottom-0 w-full pb-6 mb-[env(safe-area-inset-bottom)] flex justify-center">
            <div className="flex space-x-1">
              <span className="h-2 w-2 bg-[#ed1c24] rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="h-2 w-2 bg-[#ed1c24] rounded-full animate-bounce" style={{ animationDelay: '100ms' }} />
              <span className="h-2 w-2 bg-[#ed1c24] rounded-full animate-bounce" style={{ animationDelay: '200ms' }} />
            </div>
          </div>
        </div>
      </div>
    )
  }
  
  export default SplashScreen