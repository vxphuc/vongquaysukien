import { useEffect, useState, useRef, useMemo } from 'react';
import { Canvas, useFrame, useLoader } from '@react-three/fiber';
import { Physics, useSphere, useCompoundBody } from '@react-three/cannon';
import { Environment, Text, ContactShadows, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';


// --- 1. CẤU HÌNH KÍCH THƯỚC ---
const BALL_COUNT = 100;    // Số bóng
const BALL_SIZE = 0.28;   // Kích thước bóng (nhỏ lại xíu cho hợp lồng)
const CAGE_RADIUS = 2.9;  // Bán kính lồng (Đã thu nhỏ)
// const SPIN_DURATION = 4000;
const CAGE_THICKNESS = 1; // Độ dày của thành lồng
const CAGE_OFFSET_Y = 0.7;

const BALL_COLORS = [
    "#FF5733", "#33FF57", "#3357FF", "#FF33A8", "#A833FF", 
    "#33FFF5", "#FFC300", "#C70039", "#900C3F", "#f70303"
];

// --- 2. QUẢ BÓNG VẬT LÝ ---
interface BallProps {
    id: number;
    position: [number, number, number];
    color: string;
    currentWinnerId: number | null;
    results: number[];              // Thêm cái này để biết lịch sử trúng
}

const PhysBall = ({ id, position, color, currentWinnerId, results }: BallProps) => {
  // Bóng được coi là "Xong đời" nếu nó đang là winner HOẶC đã nằm trong danh sách kết quả
  const isFinished = id === currentWinnerId || results.includes(id);

  const [ref, api] = useSphere(() => ({
    mass: 1,
    position,
    args: [BALL_SIZE],
    restitution: 0.8,
    friction: 0.1,
  }) as any);

  useFrame(() => {
    if (isFinished) {
      // Bóng trúng giải vẫn rơi về ống ở dưới chân đế (giữ nguyên vị trí cũ)
      api.position.set(0, -CAGE_RADIUS - 1.5, 0.5);
      api.velocity.set(0, 0, 0);
      api.angularVelocity.set(0, 0, 0);
    } else {
      const pos = ref.current?.getWorldPosition(new THREE.Vector3());
      if (pos) {
        // --- SỬA LẠI TÍNH TOÁN LỰC HÚT ---
        // Tính khoảng cách so với TÂM LỒNG CẦU (đã dịch lên CAGE_OFFSET_Y)
        const dx = pos.x;
        const dy = pos.y - CAGE_OFFSET_Y; // Trừ đi độ lệch
        const dz = pos.z;
        const distance = Math.sqrt(dx*dx + dy*dy + dz*dz); // Tự tính Pitago cho nhanh

        const maxDistance = CAGE_RADIUS - BALL_SIZE - 0.2; 
        if (distance > maxDistance) {
          // Vector hướng về tâm lồng cầu (0, 1, 0)
          const force = (distance - maxDistance) * 5;
          api.velocity.set(
            -dx / distance * force, // Normalize và đảo chiều thủ công
            -dy / distance * force,
            -dz / distance * force
          );
        }
      }
    }
  });

  return (
    <mesh ref={ref as any} castShadow receiveShadow>
      <sphereGeometry args={[BALL_SIZE, 16, 16]} />
      <meshPhysicalMaterial 
        color={color} 
        metalness={0.1} 
        roughness={0.1} 
        clearcoat={1} 
      />
      <Text
        position={[0, 0, BALL_SIZE]}
        fontSize={0.25}
        color="white"
        anchorX="center"
        anchorY="middle"
        characters="0123456789"
      >
        {id}
      </Text>
    </mesh>
  );
};

// --- 3. MÁY QUAY (LỒNG + CHÂN ĐẾ) ---
const LotteryMachine = ({ isSpinning }: { isSpinning: boolean }) => {
  // A. VẬT LÝ LỒNG QUAY (HỘP TÀNG HÌNH GIỮ BÓNG)
  const thickness = CAGE_THICKNESS; 
  // Tính toán kích thước hộp sao cho bóng nằm gọn trong cầu bán kính CAGE_RADIUS
  // 1.55 là hệ số căn chỉnh để hộp vuông nội tiếp đẹp trong cầu
  const boxSize = CAGE_RADIUS * 1.4; 
  const offset = boxSize / 2 + thickness;
  const logoTexture = useLoader(THREE.TextureLoader, '/Artboard5.png');

  const [physRef, api] = useCompoundBody(() => ({
    mass: 0, 
    type: 'Kinematic',
    position: [0, CAGE_OFFSET_Y, 0], // <--- THÊM DÒNG NÀY: Nâng khung vật lý lên
    shapes: [
      // ... giữ nguyên các shape bên trong, chúng sẽ tự động đi theo position cha
      { type: 'Box', args: [boxSize, thickness, boxSize], position: [0, -offset, 0] },
      { type: 'Box', args: [boxSize, thickness, boxSize], position: [0, offset, 0] },
      { type: 'Box', args: [thickness, boxSize, boxSize], position: [-offset, 0, 0] },
      { type: 'Box', args: [thickness, boxSize, boxSize], position: [offset, 0, 0] },
      { type: 'Box', args: [boxSize, boxSize, thickness], position: [0, 0, -offset] },
      { type: 'Box', args: [boxSize, boxSize, thickness], position: [0, 0, offset] },
    ],
  }));

  // Ref hình ảnh lồng cầu (để xoay)
  const cageVisualRef = useRef<THREE.Group>(null);

  useFrame((_state, delta) => {
    if (isSpinning) {
      // Xoay vật lý
      api.angularVelocity.set(6, 0, 0); 
      // Xoay hình ảnh
      if (cageVisualRef.current) cageVisualRef.current.rotation.x += 6 * delta;
    } else {
      api.angularVelocity.set(0, 0, 0);
      // Hãm đà quán tính
      if (cageVisualRef.current) {
         // Hiệu ứng lắc lư nhẹ khi dừng
         const currentRot = cageVisualRef.current.rotation.x;
         cageVisualRef.current.rotation.x = THREE.MathUtils.lerp(currentRot, Math.round(currentRot / (Math.PI*2)) * Math.PI*2, 0.05);
      }
    }
  });

  const goldMaterial = <meshStandardMaterial color="#ededed" metalness={0.8} roughness={0.2} />;

  return (
    <group>
      {/* 1. PHẦN CHÂN ĐẾ (ĐỨNG YÊN) */}
      <group position={[0, -CAGE_RADIUS - 1.5, 0]}>
         {/* Ống hứng bóng */}
         <mesh position={[0, 1, 0.5]} receiveShadow>
             <cylinderGeometry args={[1.5, 1, 2.8, 32, 1, true]} />
             <meshStandardMaterial color="#206a37" side={THREE.DoubleSide} />
         </mesh>
         
         {/* Thân máy */}
         <group position={[0, -1, 0]}>
             {/* 1. Khối hộp màu xanh (Phần nền) */}
             <mesh castShadow receiveShadow>
                 <boxGeometry args={[4, 6.3, 3]} />
                 <meshStandardMaterial color="#206a37" />
             </mesh>
             
             <mesh 
                position={[0, 3.47, -3.6]} // Đẩy lên cao hơn xíu (3.5) và ra xa hơn (-2.61)
                rotation={[0, Math.PI, 0]} // Xoay 180 độ để quay mặt về phía camera
             >
                 {/* args={[Rộng, Cao]} 
                    Bạn chỉnh 2 số này để logo không bị méo nhé.
                    Ví dụ: Nếu logo hình vuông thì để [2, 2], hình chữ nhật thì [3, 1.5]
                 */}
                 <planeGeometry args={[1.1, 0.8]} /> 
                 
                 <meshBasicMaterial 
                    map={logoTexture} 
                    transparent={true} // Bắt buộc bật nếu logo xóa phông
                    opacity={1}
                    side={THREE.DoubleSide}
                 />
             </mesh>
         </group>
         
         {/* Trục đỡ lồng cầu (2 bên) */}
         {/* <mesh position={[-CAGE_RADIUS - 0.2, CAGE_RADIUS + 1.5, 0]} rotation={[0,0,0]}>
             <boxGeometry args={[0.5, CAGE_RADIUS * 2, 0.5]} />
             <meshStandardMaterial color="#555" />
         </mesh>
         <mesh position={[CAGE_RADIUS + 0.2, CAGE_RADIUS + 1.5, 0]} rotation={[0,0,0]}>
             <boxGeometry args={[0.5, CAGE_RADIUS * 2, 0.5]} />
             <meshStandardMaterial color="#555" />
         </mesh> */}
      </group>

      {/* 2. VẬT LÝ LỒNG (TÀNG HÌNH) */}
      <mesh ref={physRef as any} visible={false} />

      {/* 3. HÌNH ẢNH LỒNG CẦU (XOAY) */}
      <group ref={cageVisualRef} position={[0, CAGE_OFFSET_Y, 0]}>
          {/* Kính cầu */}
          <mesh castShadow receiveShadow>
              <sphereGeometry args={[CAGE_RADIUS, 64, 64]} />
              <meshPhysicalMaterial 
                  color="white" 
                  transmission={0.5} 
                  opacity={0.3}
                  transparent
                  roughness={0}
                  thickness={1}
                  ior={4}
              />
          </mesh>
          {/* Khung kim loại trang trí */}
          {/* Vòng đai ngang */}
          <mesh 
              position={[0, 0, -0.1]}
              rotation={[0, 0, Math.PI/2]}>
               <torusGeometry args={[CAGE_RADIUS, 0.03, 5, 100]} />
               {goldMaterial}
          </mesh>
          <mesh rotation={[17.3, 0, Math.PI/2]}>
               <torusGeometry args={[CAGE_RADIUS, 0.03, 5, 100]} />
               {goldMaterial}
          </mesh>
          <mesh rotation={[16.7, 0, Math.PI/2]}>
               <torusGeometry args={[CAGE_RADIUS, 0.03, 5, 100]} />
               {goldMaterial}
          </mesh>
          <mesh rotation={[17.8, 0, Math.PI/2]}>
               <torusGeometry args={[CAGE_RADIUS, 0.03, 5, 100]} />
               {goldMaterial}
          </mesh>
          {/* Vòng đai dọc */}
          {/* <mesh rotation={[0, Math.PI/2, 0]}>
               <torusGeometry args={[CAGE_RADIUS, 0.1, 16, 100]} />
               {goldMaterial}
          </mesh> */}
          {/* Trục xoay ngang */}
          {/* <mesh rotation={[0, 0, Math.PI/2]}>
               <cylinderGeometry args={[0.2, 0.2, CAGE_RADIUS * 2.2, 16]} />
               {goldMaterial}
          </mesh> */}
          {/* 1. Trục bên Trái */}
          <mesh position={[-CAGE_RADIUS, 0, 0]} rotation={[0, 0, Math.PI/2]}>
               {/* args: [Bán kính trên, BK dưới, Độ dài trục, Độ mịn] */}
               <cylinderGeometry args={[0.3, 0.3, 0.15, 16]} />
               {goldMaterial}
          </mesh>

          {/* 2. Trục bên Phải */}
          <mesh position={[CAGE_RADIUS, 0, 0]} rotation={[0, 0, Math.PI/2]}>
               <cylinderGeometry args={[0.3, 0.3, 0.15, 16]} />
               {goldMaterial}
          </mesh>
      </group>
    </group>
  );
};

// --- 4. SÀN NHÀ (ĐỂ BÓNG RƠI KHÔNG LỌT HỐ) ---
const Floor = () => {
  const [ref] = useCompoundBody(() => ({ 
    type: 'Static',
    shapes: [{ type: 'Plane', position: [0, -8, 0], rotation: [-Math.PI / 2, 0, 0] }]
  }));
  return (
    <mesh ref={ref as any} receiveShadow>
        <planeGeometry args={[100, 100]} />
        <meshStandardMaterial color="#000000" />
    </mesh>
  );
};

// --- 4.5. API SERVICE ---
interface PrizeApiRequest {
  songuoithamdu: number;
  soluongtrung: number;
}
interface WinnerInfo {
    hovaten: string;
    id: number;
    stt: number;
}
interface SpinResponse {
    ket_qua: number[];
    ten: WinnerInfo[];
}
const fetchPrizeList = async (params: PrizeApiRequest): Promise<SpinResponse | null> => {
  try {
    const requestBody = {
        songuoithamdu: params.songuoithamdu,
        soluongtrung: params.soluongtrung
    };

    const response = await fetch('http://103.124.92.230:8002/quay-thuong', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody)
    });
    
    if (!response.ok) return null;

    // Trả về dữ liệu JSON có chứa danh sách tên
    return await response.json(); 
  } catch (error) {
    console.error('Error triggering spin:', error);
    return null;
  }
};
interface HistoryItem {
    sotrungthuong: number;
    hovaten: string;
}

const fetchHistory = async (): Promise<HistoryItem[]> => {
    try {
        const response = await fetch('http://103.124.92.230:8002/xem-lich-su-trung', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
            }
        });

        if (!response.ok) {
            throw new Error(`API History error: ${response.status}`);
        }

        const data: HistoryItem[] = await response.json();
        console.log('Full History:', data);

        // Map từ array object [{sotrungthuong: 6}, ...] sang array number [6, ...]
        return data;

    } catch (error) {
        console.error('Error fetching history:', error);
        return [];
    }
};

// --- 5. COMPONENT CHÍNH ---
const Lottery3D = () => {
  // --- THÊM STATE ĐỂ HIỂN THỊ TÊN ---
  const [currentWinnerName, setCurrentWinnerName] = useState<string | null>(null);
  const winnerNamesMapRef = useRef<{[key: number]: string}>({});
  const [resetKey, setResetKey] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [results, setResults] = useState<number[]>([]);
  const [, setCurrentWinnerId] = useState<number | null>(null);
  const [, setPrizeList] = useState<number[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [songuoithamdu, setSonguoithamdu] = useState<number | string>(BALL_COUNT);
  const [soluongtrung, setSoluongtrung] = useState<number | string>(1);
  const [, setSpinsRemaining] = useState<number>(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const spinsRemainingRef = useRef(0);
  const resultsRef = useRef<number[]>([]);
  const prizeListRef = useRef<number[]>([]);
  const [highlightWinner, setHighlightWinner] = useState<number | null>(null);
  const [tooltip, setTooltip] = useState<{ name: string, x: number, y: number } | null>(null);
  // --- 1. KHỞI TẠO ÂM THANH ---
  // Dùng useRef để giữ nguyên đối tượng âm thanh, không bị tạo lại mỗi lần render
  const spinAudio = useRef(new Audio('/spin.m4a')); 
  const winAudio = useRef(new Audio('/win.mp3'));
  const bgMusic = useRef(new Audio('/nhacxoso.mp3'));
  // Cấu hình âm thanh khi mới vào trang
  useEffect(() => {
      // Nhạc quay thì cho lặp lại liên tục (loop)
      spinAudio.current.loop = true; 
      spinAudio.current.volume = 1.0; // Âm lượng to nhất

      // Nhạc trúng thưởng không lặp
      winAudio.current.loop = false;
      winAudio.current.volume = 1.0;

      // Nhạc nền
      bgMusic.current.loop = true; // Cho lặp lại vô tận
      bgMusic.current.volume = 0.4; // Giảm âm lượng nền
      // Hàm thử phát nhạc an toàn
      const tryPlayMusic = () => {
          bgMusic.current.play().catch(() => {
              console.log("Chờ người dùng tương tác để phát nhạc...");
          });
      };
      tryPlayMusic();

      // 3. Xử lý khi người dùng click (để vượt qua chặn Autoplay)
      const onUserInteract = () => {
          if (bgMusic.current.paused) {
              tryPlayMusic();
          }
          window.removeEventListener('click', onUserInteract);
      };
      window.addEventListener('click', onUserInteract);

      // --- 4. XỬ LÝ KHI CHUYỂN TAB (MỚI THÊM) ---
      const handleVisibilityChange = () => {
          if (document.hidden) {
              // Nếu ẩn tab -> Tạm dừng nhạc
              bgMusic.current.pause();
          } else {
              // Nếu mở lại tab -> Hát tiếp
              tryPlayMusic();
          }
      };
      document.addEventListener("visibilitychange", handleVisibilityChange);
      return () => {
          bgMusic.current.pause();
          window.removeEventListener('click', onUserInteract);
          document.removeEventListener("visibilitychange", handleVisibilityChange);
      };
  }, []);
  useEffect(() => {
      if (isSpinning) {
          // Đang quay: Reset nhạc về đầu và Bật
          spinAudio.current.currentTime = 0;
          spinAudio.current.play().catch(e => console.log("Chưa tương tác user nên trình duyệt chặn âm thanh", e));
      } else {
          // Dừng quay: Tắt nhạc quay
          spinAudio.current.pause();
      }
  }, [isSpinning]);


  interface Batch {
      id: number;
      name: string; // Tên đợt (Ví dụ: Lần 1, Lần 2...)
      winners: number[];
  }
  const [batches, setBatches] = useState<Batch[]>([]);

  useEffect(() => {
    const loadInitialHistory = async () => {
      const historyItems = await fetchHistory(); 
      
      if (historyItems && historyItems.length > 0) {
        // 1. Lưu tên
        historyItems.forEach(item => {
            winnerNamesMapRef.current[item.sotrungthuong] = item.hovaten;
        });

        // 2. Chỉ lấy số để lưu vào results
        const numberList = historyItems.map(item => item.sotrungthuong); // <--- ĐÚNG

        setResults(numberList);
        resultsRef.current = numberList;
        // ...
      }
    };
    loadInitialHistory();
  }, []);
  
  useEffect(() => {
    const loadInitialHistory = async () => {
      const historyItems = await fetchHistory(); // historyItems là mảng object
      
      if (historyItems && historyItems.length > 0) {
        // 1. Cập nhật Map Tên (QUAN TRỌNG)
        historyItems.forEach(item => {
            winnerNamesMapRef.current[item.sotrungthuong] = item.hovaten;
        });

        // 2. Tách lấy mảng số để chạy logic game
        const numberList = historyItems.map(item => item.sotrungthuong);

        setResults(numberList);
        resultsRef.current = numberList;

        setBatches([{
            id: 1, 
            name: "LỊCH SỬ CŨ", 
            winners: numberList
        }]);
      }
    };
    loadInitialHistory();
  }, []);
  const initialBalls = useMemo(() => {
    const temp = [];
    const totalBalls = Number(songuoithamdu) || 0;
    // Dùng biến state 'songuoithamdu' để tạo vòng lặp
    for (let i = 0; i < totalBalls; i++) {
      temp.push({
        id: i + 1,
        pos: [
          (Math.random() - 0.5) * (CAGE_RADIUS * 0.6), 
          (Math.random() - 0.5) * (CAGE_RADIUS * 0.6) + CAGE_OFFSET_Y,
          (Math.random() - 0.5) * (CAGE_RADIUS * 0.6)
        ] as [number, number, number],
        color: BALL_COLORS[i % BALL_COLORS.length]
      });
    }
    return temp;
  }, [songuoithamdu, resetKey]);

  const deleteHistory = async () => {
    try{
      const res = await fetch('http://103.124.92.230:8002/xoa-toan-bo-ket-qua',{
        method: 'DELETE',
      })
      if (!res.ok) {
            console.error("Lỗi khi xóa:", res.status);
            return false;
        }
        return true;
    } catch (error) {
        console.error("Lỗi kết nối API xóa:", error);
        return false;
    }
  }
  const handleDeleteHistory = async () => {
    if (!window.confirm("Bạn có chắc muốn xóa toàn bộ lịch sử trúng thưởng không?")) {
        return;
    }
    setIsLoading(true);
    const success = await deleteHistory();
    if (success) {
      setResults([]);
      resultsRef.current = [];
      setBatches([]);// Xóa danh sách chia đợt
      setPrizeList([]);
      prizeListRef.current = [];
      setCurrentWinnerId(null);
      setHighlightWinner(null);
      setResetKey(prev => prev + 1);
      alert("Đã xóa sạch lịch sử thành công!");
    }else{
      alert("Có lỗi xảy ra, không thể xóa lịch sử!");
    }
    setIsLoading(false);
  };
  const startSpin = async () => {
    const totalBalls = Number(songuoithamdu);
    if (isSpinning || results.length >= totalBalls) return;
    const nextBatchId = batches.length > 0 ? batches[batches.length - 1].id + 1 : 1;
    const newBatch: Batch = {
        id: nextBatchId,
        name: `LẦN QUAY THỨ ${nextBatchId}`, // Tên hiển thị
        winners: [] 
    };
    setBatches(prev => [...prev, newBatch]);
    setIsSpinning(true);
    setCurrentWinnerId(null);
    setIsLoading(true);
    
    // Đồng bộ Ref với State hiện tại nếu bắt đầu mới
    if (results.length === 0) resultsRef.current = [];
    
    try {
        // BƯỚC 1: Gọi POST để server quay thưởng (Trigger)
        const spinData = await fetchPrizeList({
            songuoithamdu: Number(songuoithamdu),
            soluongtrung: Number(soluongtrung)
        });
        if (spinData && spinData.ten) {
            spinData.ten.forEach(person => {
                // Lưu vào map: ID số 2 tên là "Đinh Thị Thu Trang"
                winnerNamesMapRef.current[person.id] = person.hovaten;
            });
        }
        // BƯỚC 2: Gọi GET để lấy toàn bộ lịch sử
        const fullHistoryItems = await fetchHistory();
        fullHistoryItems.forEach(item => {
            winnerNamesMapRef.current[item.sotrungthuong] = item.hovaten;
        });
        const fullHistoryNumbers = fullHistoryItems.map(item => item.sotrungthuong);
        // BƯỚC 3: Lọc ra những số MỚI (có trong lịch sử nhưng chưa hiện trên bảng kết quả)
        // resultsRef.current chứa các số đã quay xong các vòng trước
        const currentDisplayed = resultsRef.current;
        
        // Tìm những số nằm trong history mà chưa nằm trong displayed
        const newWinners = fullHistoryNumbers.filter(num => !currentDisplayed.includes(num));

        if (newWinners.length > 0) {
            console.log("New winners to animate:", newWinners);
            setPrizeList(newWinners);
            prizeListRef.current = newWinners; // Cập nhật Ref danh sách giải thưởng
            
            // Cập nhật số lượt quay bằng chính số lượng giải mới tìm thấy
            spinsRemainingRef.current = newWinners.length;
            setSpinsRemaining(newWinners.length);
        } else {
            console.warn("Không tìm thấy kết quả mới từ API Lịch sử");
            spinsRemainingRef.current = 0;
        }

    } catch (err) {
        console.error("Lỗi quy trình quay số:", err);
    }
    
    setIsLoading(false);
    const dynamicDuration = getDynamicSpinDuration(Number(soluongtrung));
    
    // console.log("Thời gian quay lượt này:", dynamicDuration, "ms");
    timerRef.current = setTimeout(() => stopSpinAndPickWinner(), dynamicDuration);
  };

  const getDynamicSpinDuration = (count: number) => {
      // Nếu quay 1 người -> Lâu nhất (5 giây)
      if (count <= 1) return 5000;
      
      // Nếu quay >= 30 người -> Nhanh nhất (2 giây)
      if (count >= 30) return 2000;

      // Nếu nằm trong khoảng 2 - 29 người: Tính toán giảm dần đều
      // Công thức: Càng nhiều người thì thời gian càng giảm
      // 8000 (max) - 2000 (min) = 6000ms chênh lệch
      const step = 4000 / 29; 
      const decreaseAmount = (count - 1) * step;
      
      return Math.floor(5000 - decreaseAmount);
  };

  const stopSpinAndPickWinner = () => {
      setIsSpinning(false);
      
      let newWinnerId: number | null = null;
      
      // Lấy dữ liệu từ REF để đảm bảo mới nhất
      const currentPrizeList = prizeListRef.current;
      const currentResults = resultsRef.current;

      // Logic chọn số (Dùng Ref thay vì State)
      if (currentPrizeList.length > 0) {
        const availablePrizes = currentPrizeList.filter(id => !currentResults.includes(id));
        if (availablePrizes.length > 0) {
          newWinnerId = availablePrizes[Math.floor(Math.random() * availablePrizes.length)];
        }
      } else {
        const availableIds = initialBalls.map(b => b.id).filter(id => !currentResults.includes(id));
        if (availableIds.length > 0) {
          newWinnerId = availableIds[Math.floor(Math.random() * availableIds.length)];
        }
      }
      
      if (newWinnerId !== null) {
        // 2. Kích hoạt hiệu ứng "Bóng rơi xuống ống" (Vật lý)
        setCurrentWinnerId(newWinnerId);
        
        // 3. Kích hoạt hiệu ứng "Hiện to giữa màn hình" (UI)
        setHighlightWinner(newWinnerId);
        const name = winnerNamesMapRef.current[newWinnerId] || "Không xác định";
        setCurrentWinnerName(name);
        winAudio.current.currentTime = 0;
        winAudio.current.play().catch(e => console.log(e));
        // --- TẠO ĐỘ TRỄ ĐỂ CHỜ ANIMATION XONG MỚI CẬP NHẬT LIST ---
        setTimeout(() => {
            // Sau 2 giây (khớp với animation CSS), mới thêm vào danh sách kết quả
            const newResults = [...resultsRef.current, newWinnerId]; // Lưu ý dùng resultsRef.current để lấy list mới nhất
            setResults(newResults);
            resultsRef.current = newResults;

            setBatches(prevBatches => {
                // Copy mảng cũ ra
                const updatedBatches = [...prevBatches];
                // Lấy batch cuối cùng (là cái vừa tạo lúc bấm nút)
                const lastBatch = updatedBatches[updatedBatches.length - 1];
                
                // Nếu tìm thấy batch và bóng này chưa có trong đó thì push vào
                if (lastBatch && !lastBatch.winners.includes(newWinnerId)) {
                    // Tạo bản sao của lastBatch để React nhận biết thay đổi
                    updatedBatches[updatedBatches.length - 1] = {
                        ...lastBatch,
                        winners: [...lastBatch.winners, newWinnerId] // Thêm bóng vào list
                    };
                }
                return updatedBatches;
            });
            // Tắt hiệu ứng giữa màn hình
            setHighlightWinner(null);
            setCurrentWinnerName(null);
            // --- LOGIC LẶP LẠI (Dời vào trong setTimeout) ---
            spinsRemainingRef.current -= 1;
            const remaining = spinsRemainingRef.current;
            setSpinsRemaining(remaining);
            
            if (remaining > 0 && resultsRef.current.length < Number(songuoithamdu)) {
                // Nghỉ thêm 0.5s rồi quay tiếp
                timerRef.current = setTimeout(() => {
                setIsSpinning(true);
                // Reset winner ID vật lý để sẵn sàng cho vòng sau (nếu muốn bóng cũ nằm yên thì không cần null dòng này, nhưng để an toàn cho logic chọn mới)
                // setCurrentWinnerId(null); <--- Bỏ dòng này nếu muốn bóng cũ nằm im dưới lỗ
                const loopDuration = getDynamicSpinDuration(Number(soluongtrung));
                timerRef.current = setTimeout(() => stopSpinAndPickWinner(), loopDuration);
                }, 500);
            } else {
                timerRef.current = null;
            }

        }, 2500); // 2500ms = 2.5 giây (Khớp với animation CSS)
      } else {
          // Trường hợp không tìm thấy số trúng (hết số), dừng luôn
          timerRef.current = null;
      }
  };

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  return (
    <div className="lottery-container">
      {highlightWinner !== null && (
          <div className="winner-overlay" style={{ flexDirection: 'column' }}>
              <div className="winner-card">
                  <span className="winner-text">{highlightWinner}</span>
              </div>
              {currentWinnerName && (
                  <div style={{
                      marginTop: '30px',
                      color: '#fff',
                      fontSize: '40px',
                      fontWeight: 'bold',
                      textShadow: '0 0 10px #FFD700',
                      textAlign: 'center',
                      background: 'rgba(0,0,0,0.6)',
                      padding: '10px 30px',
                      borderRadius: '10px',
                      border: '1px solid #FFD700',
                      animation: 'fadeIn 0.5s ease-out'
                  }}>
                      {currentWinnerName}
                  </div>
              )}
          </div>
      )}

      {/* --- PHẦN BÊN TRÁI: KẾT QUẢ --- */}
      <div className="ui-panel panel-left">
        <div className="results-panel">
            <h3 style={{ borderBottom: '1px solid #555', paddingBottom: '10px', color: '#FFD700' }}>
                DANH SÁCH TRÚNG THƯỞNG
            </h3>
            
            {/* Hiển thị danh sách cuộn */}
            <div style={{ display: 'flex', flexDirection: 'column-reverse' }}> 
            {/* flexDirection: 'column-reverse' để đợt quay mới nhất hiện lên đầu */}
                
                {batches.map((batch) => (
                    <div key={batch.id} style={{ marginBottom: '15px' }}>
                        {/* Tiêu đề đợt quay */}
                        <div style={{ 
                            color: '#00ffea', 
                            fontSize: '14px', 
                            fontWeight: 'bold', 
                            marginBottom: '5px',
                            textTransform: 'uppercase'
                        }}>
                            {batch.name} <span style={{color: '#fff', fontWeight: 'normal'}}>({batch.winners.length} vé)</span>
                        </div>

                        {/* Danh sách bóng trong đợt này */}
                        <div className="results-list">
                            {batch.winners.map(id => (
                                <div key={id} className="result-ball"
                                onMouseEnter={(e) => {
                                        const rect = e.currentTarget.getBoundingClientRect();
                                        const name = winnerNamesMapRef.current[id] || "Chưa cập nhật tên";
                                        // Hiển thị tooltip bên phải quả bóng
                                        setTooltip({ 
                                            name: name, 
                                            x: rect.right + 10, 
                                            y: rect.top 
                                        });
                                    }}
                                    onMouseLeave={() => setTooltip(null)}
                                > {/* Chỉnh bóng nhỏ lại xíu cho gọn */}
                                    {id}
                                </div>
                            ))}
                        </div>
                    </div>
                ))}

                {/* Nếu chưa có dữ liệu nào */}
                {batches.length === 0 && (
                    <div style={{ color: '#777', fontStyle: 'italic' }}>Chưa có kết quả nào...</div>
                )}
            </div>
        </div>
      </div>

      {/* --- PHẦN BÊN PHẢI: ĐIỀU KHIỂN & CÀI ĐẶT --- */}
      <div className="ui-panel panel-right">
        <div className="input-container">
          <div className="input-group">
            <label>Số người tham dự:</label>
            <input 
              type="text"  // Đổi thành text để xử lý linh hoạt hơn
              inputMode="numeric" // Bàn phím số trên điện thoại
              value={songuoithamdu}
              disabled={isSpinning} // Khóa khi đang quay
              
              // 1. Cho phép xóa trắng và nhập số
              onChange={(e) => {
                  const val = e.target.value;
                  
                  // 1. Nếu xóa hết thì cho phép rỗng
                  if (val === '') {
                      setSonguoithamdu('');
                  } 
                  // 2. Nếu là số thì kiểm tra giới hạn
                  else if (!isNaN(Number(val))) {
                      let num = Number(val);

                      // --- GIỚI HẠN TỐI ĐA 350 ---
                      if (num > 350) num = 350; 
                      // ---------------------------

                      setSonguoithamdu(num);
                  }
              }}

              // 2. Khi click ra ngoài hoặc Enter -> Tự điền số 1 nếu đang rỗng
              onBlur={() => {
                  let val = Number(songuoithamdu);
                  if (!val || val < 1) setSonguoithamdu(1);
                  else if (val > 350) setSonguoithamdu(350); 
                  else setSonguoithamdu(val);
              }}
            />
            <div style={{position: 'absolute', bottom: '-15px', right: '0', fontSize: '10px', color: '#777'}}>
                (Tối đa: 350)
            </div>
          </div>
          <div className="input-group">
            <label>Số lượng trúng:</label>
            <input 
              type="text"
              inputMode="numeric"
              value={soluongtrung}
              disabled={isSpinning}
              
              onChange={(e) => {
                  const val = e.target.value;
                  if (val === '') setSoluongtrung('');
                  else if (!isNaN(Number(val))) setSoluongtrung(val);
              }}

              onBlur={() => {
                  let val = Number(soluongtrung);
                  // Kiểm tra logic: Không được nhỏ hơn 1, không được lớn hơn số bóng còn lại
                  // const maxAvailable = Number(songuoithamdu) - results.length;
                  
                  if (!val || val < 1) setSoluongtrung(1);
                  // Optional: Giới hạn không nhập quá số bóng còn lại
                  // else if (val > maxAvailable) setSoluongtrung(Math.max(1, maxAvailable));
                  else setSoluongtrung(val);
              }}
            />
          </div>
        </div>
        <button 
          onClick={startSpin}
          // SỬA DÒNG NÀY: Thêm Number()
          disabled={isSpinning || results.length >= Number(songuoithamdu) || isLoading}
          className={`spin-button ${isSpinning || isLoading ? 'disabled' : ''}`}
        >
          {isLoading ? "ĐANG TẢI..." : isSpinning ? `ĐANG QUAY...` : "QUAY SỐ"}
        </button>

        <button 
          onClick={handleDeleteHistory} // <--- Gán hàm mới vào đây
          disabled={isSpinning || isLoading} // Không cho xóa khi đang quay
          className={`spin-button ${isSpinning || isLoading ? 'disabled' : ''}`}
          // Đổi màu nút xóa sang màu đỏ cho khác biệt (tùy chọn)
          style={{ marginTop: '10px', background: 'linear-gradient(45deg, #ff3333, #990000)' }} 
        >
          {isLoading ? "ĐANG XỬ LÝ..." : "XÓA LỊCH SỬ"}
        </button>
      </div>

      <Canvas 
          shadows 
          camera={{ position: [12, 1, 0], fov: 35 }} 
          dpr={[1, 2]}
      >
        
        {/* Ánh sáng Studio đẹp mắt */}
        <ambientLight intensity={0.5} />
        <spotLight position={[10, 20, 10]} angle={0.25} penumbra={1} intensity={2} castShadow />
        <spotLight position={[-10, 10, -5]} intensity={1} color="#00ffff" />
        <pointLight position={[0, -5, 5]} intensity={0.5} color="#ff00ff" />

        <Environment preset="city" />
        
        <Physics gravity={[0, -15, 0]} iterations={20} stepSize={1/120}> 
          <LotteryMachine isSpinning={isSpinning} />
          {initialBalls.map((b) => (
            <PhysBall 
                key={`${b.id}-${resetKey}`}
                id={b.id} 
                position={b.pos} 
                color={b.color} 
                // Truyền 2 tham số quan trọng này
                currentWinnerId={highlightWinner} // Lưu ý: dùng biến highlightWinner hoặc currentWinnerId tùy state bạn đang dùng để trigger
                results={results} 
            />
          ))}
          <Floor />
        </Physics>

        {/* Khóa góc nhìn camera để cố định view */}
        <OrbitControls 
            enableZoom={false} 
            enablePan={false}
            
            // Khóa góc xoay ngang (Azimuth)
            // 0 là chính diện, Math.PI/2 là 90 độ
            minAzimuthAngle={Math.PI} 
            maxAzimuthAngle={Math.PI}
            
            // Khóa góc xoay dọc (Polar) để không nhìn từ trên đỉnh xuống
            minPolarAngle={Math.PI / 2 - 0.1} 
            maxPolarAngle={Math.PI / 2 - 0.1} 
        />
                
        {/* Bóng đổ dưới sàn */}
        <ContactShadows position={[0, 0, 0]} opacity={0.5} scale={20} blur={2} far={4} />
      </Canvas>
      {tooltip && (
          <div style={{
              position: 'fixed',
              top: tooltip.y,
              left: tooltip.x,
              transform: 'translateY(-25%)', // Căn giữa theo chiều dọc so với bóng
              backgroundColor: 'rgba(0, 0, 0, 0.9)',
              color: '#FFD700',
              padding: '10px 20px',
              borderRadius: '6px',
              border: '1px solid #FFD700',
              zIndex: 9999,
              pointerEvents: 'none', // Để chuột không bị vướng vào tooltip
              whiteSpace: 'nowrap',
              boxShadow: '0 4px 15px rgba(0,0,0,0.5)',
              fontSize: '22px',
              fontWeight: 'bold'
          }}>
              {tooltip.name}
              {/* Mũi tên chỉ sang trái (Trang trí) */}
              <div style={{
                  position: 'absolute',
                  left: '-6px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  width: 0, 
                  height: 0, 
                  borderTop: '6px solid transparent',
                  borderBottom: '6px solid transparent', 
                  borderRight: '6px solid #FFD700' 
              }}/>
          </div>
      )}
    </div>
    
  );
};

export default Lottery3D;