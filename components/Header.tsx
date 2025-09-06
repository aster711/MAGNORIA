import React from 'react';

const Header: React.FC = () => {
  return (
    <header className="py-6 bg-brand-gray/50 backdrop-blur-sm sticky top-0 z-20">
      <div className="container mx-auto px-4 flex items-center justify-center">
         <h1 className="text-2xl md:text-4xl font-bold text-center tracking-wider text-white">
          <span className="text-brand-neon">マグノリア</span>
        </h1>
      </div>
    </header>
  );
};

export default Header;
