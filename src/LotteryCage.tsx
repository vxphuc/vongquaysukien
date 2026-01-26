import React from 'react';
import longquayImage from '../public/longquay.jpg';

const LotteryCage: React.FC<{ results: number[] }> = ({ results }) => {
  return (
    <div style={{ 
      width: '100%', 
      height: '100%', 
      pointerEvents: 'none' 
    }}>
      <svg viewBox="0 0 500 500" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="goldGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#BF953F" />
            <stop offset="50%" stopColor="#FCF6BA" />
            <stop offset="100%" stopColor="#AA771C" />
          </linearGradient>
          
          <radialGradient id="glassShine" cx="30%" cy="30%" r="50%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.3)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </radialGradient>
        </defs>

        {/* --- PHẦN LỒNG QUAY --- */}
        <g transform="translate(250, 250)">
          {/* Khung tròn ngoài */}
          <circle cx="0" cy="0" r="145" fill="rgba(20,30,50,0.2)" stroke="url(#goldGradient)" strokeWidth="12" />
          
          {/* Nan hoa 3D */}
          <ellipse cx="0" cy="0" rx="145" ry="145" fill="none" stroke="rgba(255,215,0,0.3)" strokeWidth="1" />
          <ellipse cx="0" cy="0" rx="145" ry="50" fill="none" stroke="rgba(255,215,0,0.5)" strokeWidth="2" transform="rotate(0)" />
          <ellipse cx="0" cy="0" rx="145" ry="50" fill="none" stroke="rgba(255,215,0,0.5)" strokeWidth="2" transform="rotate(45)" />
          <ellipse cx="0" cy="0" rx="145" ry="50" fill="none" stroke="rgba(255,215,0,0.5)" strokeWidth="2" transform="rotate(90)" />
          <ellipse cx="0" cy="0" rx="145" ry="50" fill="none" stroke="rgba(255,215,0,0.5)" strokeWidth="2" transform="rotate(135)" />

          {/* Trục giữa */}
          <circle cx="0" cy="0" r="18" fill="url(#goldGradient)" />
          
          {/* Tay cầm bên phải */}
          <rect x="145" y="-6" width="25" height="12" fill="url(#goldGradient)" />
        </g>

        {/* --- HIỆU ỨNG KÍNH (Không xoay) --- */}
        <circle cx="250" cy="250" r="145" fill="url(#glassShine)" pointerEvents="none" />
      </svg>

      {/* --- HÌNH ẢNH LỒNG QUAY VÀ KẾT QUẢ --- */}
      <div style={{ 
        position: 'absolute', 
        top: '50%', 
        left: '50%', 
        transform: 'translate(-50%, -50%)',
        pointerEvents: 'auto'
      }}>
        <img src={longquayImage} alt="Lồng quay" style={{ width: '300px', height: 'auto' }} />
        
        {/* Logic để hiển thị số kết quả */}
        <div className="results" style={{ 
          marginTop: '20px', 
          display: 'flex', 
          justifyContent: 'center', 
          flexWrap: 'wrap' 
        }}>
          {results.map((result, index) => (
            <div key={index} className="result-item" style={{ 
              backgroundColor: 'rgba(255, 255, 255, 0.8)', 
              borderRadius: '5px', 
              padding: '10px 15px', 
              margin: '5px',
              boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
            }}>
              {result}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default LotteryCage;