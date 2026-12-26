import React from 'react';
import { X } from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, children }) => {
  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in-up"
      onClick={onClose}
    >
      <div 
        className="relative w-full max-w-[440px] bg-[#070b14]/90 backdrop-blur-xl border border-white/15 rounded-xl shadow-2xl shadow-black/60" 
        onClick={(e) => e.stopPropagation()} 
      >
        {/* Close Button */}
        <button 
          className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-md transition-premium z-10"
          onClick={onClose}
        >
          <X className="w-5 h-5" />
        </button>
        
        {/* Children (SignIn or SignUp content) */}
        <div className="p-8 pt-10">
          {children}
        </div>
      </div>
    </div>
  );
};

export default AuthModal;