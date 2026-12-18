export default function Logo({ className = "w-10 h-10" }) {
  return (
    <svg 
      className={className} 
      viewBox="0 0 100 100" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Glow Effect / Drop Shadow */}
      <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="2" result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="over" />
      </filter>

      <g filter="url(#glow)">
        {/* Trajectory curve */}
        <path 
          d="M 30 85 C 50 90, 80 80, 90 50" 
          stroke="url(#cyanGradient)" 
          strokeWidth="2.5" 
          strokeLinecap="round" 
          fill="none"
        />

        {/* Airplane */}
        <g transform="translate(85, 45) rotate(-35)">
          <path 
            d="M 0,-4 L 10,0 L 0,4 L -2,1 L -6,1 L -8,3 L -10,0 L -8,-3 L -6,-1 L -2,-1 Z" 
            fill="url(#cyanGradient)" 
            stroke="url(#cyanGradient)"
            strokeWidth="0.5"
            strokeLinejoin="round"
          />
        </g>

        {/* Geometric Globe / Network */}
        {/* Outer Hexagon / Octagon points */}
        <polygon 
          points="50,15 75,30 75,60 50,75 25,60 25,30" 
          stroke="url(#cyanGradient)" 
          strokeWidth="2" 
          fill="none" 
          strokeLinejoin="round"
        />
        
        {/* Inner structure lines */}
        <line x1="50" y1="15" x2="50" y2="75" stroke="url(#cyanGradient)" strokeWidth="1.5" />
        <line x1="25" y1="30" x2="75" y2="60" stroke="url(#cyanGradient)" strokeWidth="1.5" />
        <line x1="25" y1="60" x2="75" y2="30" stroke="url(#cyanGradient)" strokeWidth="1.5" />
        
        {/* Central Triangle / Diamond structure */}
        <polygon 
          points="50,25 65,45 35,45" 
          stroke="url(#cyanGradient)" 
          strokeWidth="1.5" 
          fill="none"
          strokeLinejoin="round"
        />
        <polygon 
          points="50,65 65,45 35,45" 
          stroke="url(#cyanGradient)" 
          strokeWidth="1.5" 
          fill="none"
          strokeLinejoin="round"
        />

        {/* Nodes (Dots) */}
        {[
          [50, 15], [75, 30], [75, 60], [50, 75], [25, 60], [25, 30],
          [50, 25], [65, 45], [35, 45], [50, 65], [50, 45]
        ].map((point, i) => (
          <circle 
            key={i} 
            cx={point[0]} 
            cy={point[1]} 
            r="3.5" 
            fill="#041021" 
            stroke="url(#cyanGradient)" 
            strokeWidth="1.5"
          />
        ))}
      </g>

      <defs>
        <linearGradient id="cyanGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#00d4ff" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
      </defs>
    </svg>
  );
}
