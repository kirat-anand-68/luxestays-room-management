const { useState, useEffect, useMemo, useRef, useCallback } = React;

const API_URL = 'http://localhost:5000/api';
// Quick API wrapper that automatically adds tokens to headers
const apiRequest = async (endpoint, options = {}) => {
  const token = localStorage.getItem('token');
  const headers = { ...options.headers };

  if (token) headers['Authorization'] = `Bearer ${token}`;

  // Only add content type if we're not sending FormData (used for images)
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_URL}${endpoint}`, { ...options, headers });

  if (response.status === 401 && endpoint !== '/auth/login') {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.reload();
  }

  const data = await response.json();
  if (!response.ok) throw new Error(data.msg || data.message || 'API request failed');
  return data;
};

// --- Auth Components ---
function AuthScreen({ onLogin }) {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const endpoint = isLogin ? '/auth/login' : '/auth/register';

    try {
      const data = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(formData)
      });
      onLogin(data.token, data.user);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-box">
        <div className="logo">
          <i className='bx bx-buildings'></i> LuxeStays
        </div>
        <h2 style={{ marginBottom: '1.5rem', textAlign: 'center' }}>
          {isLogin ? 'Admin Login' : 'Admin Register'}
        </h2>
        {error && <div style={{ color: '#f43f5e', marginBottom: '1rem', textAlign: 'center' }}>{error}</div>}

        <form onSubmit={handleSubmit}>
          {!isLogin && (
            <div className="form-group">
              <label>Name</label>
              <input type="text" className="form-control" required value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} />
            </div>
          )}
          <div className="form-group">
            <label>Email Address</label>
            <input type="email" className="form-control" required value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input type="password" className="form-control" required value={formData.password} onChange={e => setFormData({ ...formData, password: e.target.value })} />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '1rem', padding: '1rem' }}>
            {isLogin ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div style={{ marginTop: '1.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
          {isLogin ? "Don't have an account? " : "Already have an account? "}
          <span
            style={{ color: '#3b82f6', cursor: 'pointer', fontWeight: 500 }}
            onClick={() => setIsLogin(!isLogin)}
          >
            {isLogin ? 'Register' : 'Login'}
          </span>
        </div>
      </div>
    </div>
  );
}

// --- Main Views ---
function DashboardOverview() {
  const [stats, setStats] = useState({ total: 0, free: 0, booked: 0 });
  const [recommendations, setRecommendations] = useState([]);

  const revenueChartRef = useRef(null);
  const occupancyChartRef = useRef(null);
  const chartInstances = useRef({});

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [occData, revData, typeData, recData] = await Promise.all([
          apiRequest('/analytics/occupancy'),
          apiRequest('/analytics/revenue'),
          apiRequest('/analytics/room-types'),
          apiRequest('/recommendations')
        ]);

        // Compute stats
        const total = occData.reduce((acc, curr) => acc + curr.value, 0);
        const free = occData.find(d => d.name === 'Available')?.value || 0;
        const booked = occData.find(d => d.name === 'Booked')?.value || 0;
        setStats({ total, free, booked });
        setRecommendations(recData);

        // Render Charts using Chart.js
        if (chartInstances.current.revenue) chartInstances.current.revenue.destroy();
        if (chartInstances.current.occupancy) chartInstances.current.occupancy.destroy();

        const ctxRev = revenueChartRef.current.getContext('2d');
        chartInstances.current.revenue = new Chart(ctxRev, {
          type: 'line',
          data: {
            labels: revData.map(d => d.month || `Month ${d._id}`),
            datasets: [{
              label: 'Revenue ($)',
              data: revData.map(d => d.revenue || d.total || 0),
              borderColor: '#8b5cf6',
              backgroundColor: 'rgba(139, 92, 246, 0.2)',
              fill: true,
              tension: 0.4
            }]
          },
          options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { labels: { color: '#f8fafc' } } },
            scales: {
              x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
              y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.05)' } }
            }
          }
        });

        const ctxOcc = occupancyChartRef.current.getContext('2d');
        chartInstances.current.occupancy = new Chart(ctxOcc, {
          type: 'doughnut',
          data: {
            labels: occData.map(d => d.name),
            datasets: [{
              data: occData.map(d => d.value),
              backgroundColor: ['#f43f5e', '#10b981', '#f59e0b'],
              borderWidth: 0
            }]
          },
          options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { position: 'right', labels: { color: '#f8fafc' } } }
          }
        });
      } catch (err) {
        console.error('Failed to load overview data', err);
      }
    };
    fetchData();

    return () => {
      if (chartInstances.current.revenue) chartInstances.current.revenue.destroy();
      if (chartInstances.current.occupancy) chartInstances.current.occupancy.destroy();
    }
  }, []);

  return (
    <>
      <header className="header">
        <div>
          <h1>Dashboard Overview</h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>Your centralized analytics and stats.</p>
        </div>
      </header>

      {/* Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon total"><i className='bx bx-door-open'></i></div>
          <div className="stat-info"><span>Total Rooms</span><h2>{stats.total}</h2></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon free"><i className='bx bx-check-circle'></i></div>
          <div className="stat-info"><span>Available</span><h2>{stats.free}</h2></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon booked"><i className='bx bx-calendar-star'></i></div>
          <div className="stat-info"><span>Booked</span><h2>{stats.booked}</h2></div>
        </div>
      </div>

      {/* Analytics Charts */}
      <div className="charts-grid">
        <div className="chart-card">
          <h3>Revenue Trends</h3>
          <div className="chart-wrapper"><canvas ref={revenueChartRef}></canvas></div>
        </div>
        <div className="chart-card">
          <h3>Room Occupancy</h3>
          <div className="chart-wrapper"><canvas ref={occupancyChartRef}></canvas></div>
        </div>
      </div>

      {/* AI Recommendations */}
      <h2 style={{ marginBottom: '1rem' }}>AI Room Recommendations for Next Guests</h2>
      <div className="room-grid" style={{ marginBottom: '2rem' }}>
        {recommendations.length > 0 ? recommendations.map(room => (
          <div key={room._id} className="room-card" style={{ borderColor: 'rgba(139, 92, 246, 0.4)' }}>
            <div className="room-image-placeholder" style={{ height: '120px' }}>
              {room.imageUrl ? <img src={room.imageUrl.startsWith('data:image') ? room.imageUrl : `http://localhost:5000/${room.imageUrl}`} alt={room.roomName} /> : <i className='bx bx-building-house'></i>}
              <div className="status-badge status-free" style={{ background: 'linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)', color: 'white', border: 'none' }}>
                <i className='bx bx-brain'></i> AI Suggested
              </div>
            </div>
            <div className="room-content" style={{ padding: '1rem' }}>
              <div className="room-header" style={{ marginBottom: 0 }}>
                <div className="room-title"><h3 style={{ fontSize: '1.1rem' }}>{room.roomName}</h3></div>
                <div className="room-price" style={{ fontSize: '1.1rem' }}>${room.pricePerNight}<span>/night</span></div>
              </div>
            </div>
          </div>
        )) : <p style={{ color: 'var(--text-secondary)' }}>No recommendations available right now.</p>}
      </div>
    </>
  );
}

function RoomsView() {
  const [rooms, setRooms] = useState([]);
  const [filterStatus, setFilterStatus] = useState('All');
  const [filterType, setFilterType] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newRoom, setNewRoom] = useState({ roomName: '', pricePerNight: '', type: 'Standard', description: '', amenities: '' });
  const [selectedFile, setSelectedFile] = useState(null);

  const [isBookOpen, setIsBookOpen] = useState(false);
  const [roomToBook, setRoomToBook] = useState(null);
  const [bookingData, setBookingData] = useState({ guestName: '', guestEmail: '', checkInDate: '', days: 1 });

  const fetchRooms = useCallback(async () => {
    try {
      const data = await apiRequest('/rooms');
      setRooms(data);
    } catch (err) {
      console.error(err);
      alert('Failed to load rooms');
    }
  }, []);

  useEffect(() => { fetchRooms(); }, [fetchRooms]);

  const filteredRooms = useMemo(() => {
    return rooms.filter(r => {
      const matchStatus = filterStatus === 'All' || r.status === filterStatus;
      const matchType = filterType === 'All' || r.type === filterType;
      const matchSearch = r.roomName.toLowerCase().includes(searchQuery.toLowerCase());
      return matchStatus && matchType && matchSearch;
    });
  }, [rooms, filterStatus, filterType, searchQuery]);

  // Add Room
  const handleAddRoom = async (e) => {
    e.preventDefault();

    let fallbackBase64 = '';
    if (selectedFile) {
      fallbackBase64 = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.readAsDataURL(selectedFile);
      });
    }

    const formData = new FormData();
    formData.append('roomName', newRoom.roomName);
    formData.append('pricePerNight', newRoom.pricePerNight);
    formData.append('type', newRoom.type);
    formData.append('description', newRoom.description);

    // Convert amenities comma separated string to array json
    const amenitiesArr = newRoom.amenities.split(',').map(a => a.trim()).filter(a => a);
    formData.append('amenities', JSON.stringify(amenitiesArr));

    if (selectedFile) {
      formData.append('image', selectedFile);
      formData.append('fallbackBase64', fallbackBase64);
    }

    try {
      await apiRequest('/rooms', { method: 'POST', body: formData });
      setIsAddOpen(false);
      setNewRoom({ roomName: '', pricePerNight: '', type: 'Standard', description: '', amenities: '' });
      setSelectedFile(null);
      fetchRooms();
    } catch (err) {
      alert(err.message);
    }
  };

  // Status Toggles
  const handleToggleStatus = async (roomId, newStatus) => {
    try {
      await apiRequest(`/rooms/${roomId}/${newStatus === 'Available' ? 'available' : 'maintenance'}`, { method: 'PATCH' });
      fetchRooms();
    } catch (err) {
      alert(err.message);
    }
  };

  // Book Room
  const handleBookRoom = async (e) => {
    e.preventDefault();
    if (!roomToBook) return;

    try {
      const start = new Date(bookingData.checkInDate);
      const end = new Date(start);
      end.setDate(start.getDate() + parseInt(bookingData.days));

      const payload = {
        guestName: bookingData.guestName,
        guestEmail: bookingData.guestEmail,
        roomId: roomToBook._id,
        checkInDate: start.toISOString(),
        checkOutDate: end.toISOString(),
        totalPrice: roomToBook.pricePerNight * parseInt(bookingData.days)
      };

      await apiRequest('/bookings', { method: 'POST', body: JSON.stringify(payload) });
      setIsBookOpen(false);
      setRoomToBook(null);
      fetchRooms(); // refresh to show booked status
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <>
      <header className="header">
        <div>
          <h1>Properties</h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>Manage and filter all rental rooms.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setIsAddOpen(true)}>
          <i className='bx bx-plus'></i> Add Room
        </button>
      </header>

      {/* Advanced Filters */}
      <div className="tools-bar" style={{ background: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border-color)', display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
        <input
          type="text"
          placeholder="Search rooms..."
          className="form-control"
          style={{ width: '250px', marginBottom: 0 }}
          value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
        />

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Status:</span>
          <select className="form-control form-select" style={{ width: 'auto', padding: '0.5rem 2rem 0.5rem 1rem' }} value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
            <option value="All">All</option>
            <option value="Available">Available</option>
            <option value="Booked">Booked</option>
            <option value="Maintenance">Maintenance</option>
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Type:</span>
          <select className="form-control form-select" style={{ width: 'auto', padding: '0.5rem 2rem 0.5rem 1rem' }} value={filterType} onChange={e => setFilterType(e.target.value)}>
            <option value="All">All Types</option>
            <option value="Standard">Standard</option>
            <option value="Studio">Studio</option>
            <option value="Suite">Suite</option>
            <option value="Apartment">Apartment</option>
          </select>
        </div>
      </div>

      {filteredRooms.length === 0 ? (
        <div className="empty-state">
          <i className='bx bx-search'></i>
          <h3>No rooms found.</h3>
        </div>
      ) : (
        <div className="room-grid">
          {filteredRooms.map(room => (
            <div key={room._id} className="room-card">
              <div className="room-image-placeholder">
                {room.imageUrl ? (
                  <img src={room.imageUrl.startsWith('data:image') ? room.imageUrl : `http://localhost:5000/${room.imageUrl}`} alt={room.roomName} />
                ) : (
                  <i className={`bx bx-${room.type === 'Suite' ? 'star' : room.type === 'Apartment' ? 'building-house' : 'hotel'}`}></i>
                )}
                <div className={`status-badge status-${room.status.toLowerCase()}`}>{room.status}</div>
              </div>

              <div className="room-content">
                <div className="room-header">
                  <div className="room-title">
                    <h3>{room.roomName}</h3>
                    <span className="room-type">{room.type}</span>
                  </div>
                  <div className="room-price">
                    ${room.pricePerNight}
                    <span>/night</span>
                  </div>
                </div>

                <div className="room-details">
                  {room.amenities?.length > 0 && (
                    <div className="detail-row" style={{ flexWrap: 'wrap' }}>
                      {room.amenities.map(am => <span key={am} style={{ background: 'rgba(255,255,255,0.05)', padding: '2px 6px', borderRadius: '4px', fontSize: '0.75rem' }}>{am}</span>)}
                    </div>
                  )}
                </div>

                <div style={{ flex: 1 }}></div>

                <div className="room-actions" style={{ marginTop: '1.5rem', flexWrap: 'wrap' }}>
                  {room.status === 'Available' && (
                    <button className="btn btn-book" style={{ width: '100%', marginBottom: '0.5rem' }} onClick={() => {
                      setRoomToBook(room);
                      setBookingData({ ...bookingData, checkInDate: new Date().toISOString().split('T')[0] });
                      setIsBookOpen(true);
                    }}>
                      <i className='bx bx-calendar-check'></i> Book Room
                    </button>
                  )}
                  {room.status === 'Booked' && (
                    <button className="btn btn-free" style={{ width: '100%', marginBottom: '0.5rem' }} onClick={() => window.location.hash = '#bookings'}>
                      <i className='bx bx-info-circle'></i> View in Bookings
                    </button>
                  )}

                  {/* Quick Maintenance Toggles */}
                  {room.status === 'Available' ? (
                    <button className="btn btn-secondary" style={{ width: '100%' }} onClick={() => handleToggleStatus(room._id, 'maintenance')}>Set Maintenance</button>
                  ) : room.status === 'Maintenance' ? (
                    <button className="btn btn-secondary" style={{ width: '100%' }} onClick={() => handleToggleStatus(room._id, 'Available')}>Mark Available</button>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ADD ROOM MODAL */}
      {isAddOpen && (
        <div className="modal-overlay" onClick={(e) => e.target.className === 'modal-overlay' && setIsAddOpen(false)}>
          <div className="modal-content" style={{ maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="modal-header">
              <h2>Add New Room</h2>
              <button className="close-btn" onClick={() => setIsAddOpen(false)}><i className='bx bx-x'></i></button>
            </div>
            <form onSubmit={handleAddRoom}>
              <div className="form-group">
                <label>Room Name</label>
                <input type="text" className="form-control" required value={newRoom.roomName} onChange={e => setNewRoom({ ...newRoom, roomName: e.target.value })} />
              </div>
              <div className="form-group" style={{ display: 'flex', gap: '1rem' }}>
                <div style={{ flex: 1 }}>
                  <label>Price / Night ($)</label>
                  <input type="number" className="form-control" required min="1" value={newRoom.pricePerNight} onChange={e => setNewRoom({ ...newRoom, pricePerNight: e.target.value })} />
                </div>
                <div style={{ flex: 1 }}>
                  <label>Room Type</label>
                  <select className="form-control form-select" value={newRoom.type} onChange={e => setNewRoom({ ...newRoom, type: e.target.value })}>
                    <option value="Standard">Standard</option>
                    <option value="Studio">Studio</option>
                    <option value="Suite">Suite</option>
                    <option value="Apartment">Apartment</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>Amenities (comma separated)</label>
                <input type="text" className="form-control" placeholder="WiFi, Pool, AC" value={newRoom.amenities} onChange={e => setNewRoom({ ...newRoom, amenities: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Room Image</label>
                <input type="file" className="form-control" style={{ padding: '0.6rem' }} accept="image/*" onChange={e => setSelectedFile(e.target.files[0])} />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setIsAddOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Room</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BOOK ROOM MODAL */}
      {isBookOpen && roomToBook && (
        <div className="modal-overlay" onClick={(e) => e.target.className === 'modal-overlay' && setIsBookOpen(false)}>
          <div className="modal-content">
            <div className="modal-header">
              <h2>Book Interface</h2>
              <button className="close-btn" onClick={() => setIsBookOpen(false)}><i className='bx bx-x'></i></button>
            </div>
            <form onSubmit={handleBookRoom}>
              <div className="form-group" style={{ marginBottom: '2rem' }}>
                <h3 style={{ marginBottom: '0.25rem' }}>{roomToBook.roomName}</h3>
                <p style={{ color: 'var(--text-secondary)' }}>${roomToBook.pricePerNight} / night</p>
              </div>
              <div className="form-group">
                <label>Guest Name</label>
                <input type="text" className="form-control" required value={bookingData.guestName} onChange={e => setBookingData({ ...bookingData, guestName: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Guest Email</label>
                <input type="email" className="form-control" required value={bookingData.guestEmail} onChange={e => setBookingData({ ...bookingData, guestEmail: e.target.value })} />
              </div>
              <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
                <div style={{ flex: 1 }}>
                  <label>Check In</label>
                  <input type="date" className="form-control" required value={bookingData.checkInDate} onChange={e => setBookingData({ ...bookingData, checkInDate: e.target.value })} />
                </div>
                <div style={{ flex: 1 }}>
                  <label>Duration (days)</label>
                  <input type="number" className="form-control" required min="1" value={bookingData.days} onChange={e => setBookingData({ ...bookingData, days: e.target.value })} />
                </div>
              </div>
              <div style={{ padding: '1rem', background: 'rgba(59, 130, 246, 0.1)', borderRadius: '8px', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between' }}>
                <span>Total Price:</span>
                <strong style={{ color: '#3b82f6', fontSize: '1.2rem' }}>${roomToBook.pricePerNight * bookingData.days}</strong>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setIsBookOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Confirm Booking</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

function BookingsView() {
  const [bookings, setBookings] = useState([]);
  const [pag, setPag] = useState({ page: 1, pages: 1, total: 0 });

  const fetchBookings = useCallback(async (page = 1) => {
    try {
      const data = await apiRequest(`/bookings?page=${page}&limit=10`);
      setBookings(data.data);
      setPag(data.pagination);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => { fetchBookings(1); }, [fetchBookings]);

  const handleCancel = async (id) => {
    if (!window.confirm("Are you sure you want to cancel this booking?")) return;
    try {
      await apiRequest(`/bookings/${id}/cancel`, { method: 'PATCH' });
      fetchBookings(pag.page);
    } catch (err) {
      alert("Failed to cancel");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Permanently delete booking?")) return;
    try {
      await apiRequest(`/bookings/${id}`, { method: 'DELETE' });
      fetchBookings(pag.page);
    } catch (err) {
      alert("Failed to delete");
    }
  };

  const formatDate = (d) => new Date(d).toLocaleDateString();

  return (
    <>
      <header className="header">
        <div>
          <h1>Bookings List</h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>Manage all guest reservations.</p>
        </div>
      </header>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Guest</th>
              <th>Room</th>
              <th>Dates</th>
              <th>Total</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {bookings.length === 0 ? (
              <tr><td colSpan="6" style={{ textAlign: 'center', padding: '2rem' }}>No bookings found.</td></tr>
            ) : bookings.map(b => (
              <tr key={b._id}>
                <td>
                  <div style={{ fontWeight: 500 }}>{b.guestName}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{b.guestEmail}</div>
                </td>
                <td>{b.roomId?.roomName || 'Unknown Room'}</td>
                <td>
                  <div style={{ fontSize: '0.85rem' }}>{formatDate(b.checkInDate)} - </div>
                  <div style={{ fontSize: '0.85rem' }}>{formatDate(b.checkOutDate)}</div>
                </td>
                <td style={{ fontWeight: 600, color: '#3b82f6' }}>${b.totalPrice}</td>
                <td>
                  <span className={`table-status status-${b.bookingStatus}`}>{b.bookingStatus}</span>
                </td>
                <td>
                  {b.bookingStatus !== 'Cancelled' && (
                    <button className="action-btn" onClick={() => handleCancel(b._id)} title="Cancel Booking">
                      <i className='bx bx-x-circle'></i>
                    </button>
                  )}
                  <button className="action-btn danger" onClick={() => handleDelete(b._id)} title="Delete Record">
                    <i className='bx bx-trash'></i>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Pagination */}
        {pag.pages > 1 && (
          <div className="pagination">
            <div className="page-info">Showing page {pag.page} of {pag.pages}</div>
            <div className="page-controls">
              <button className="page-btn" disabled={pag.page === 1} onClick={() => fetchBookings(pag.page - 1)}><i className='bx bx-chevron-left'></i> Prev</button>
              <button className="page-btn" disabled={pag.page === pag.pages} onClick={() => fetchBookings(pag.page + 1)}>Next <i className='bx bx-chevron-right'></i></button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

// --- Main App Wrapper ---
function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')) || null);

  // Use hash routing for simple navigation
  const [activeTab, setActiveTab] = useState(window.location.hash.replace('#', '') || 'dashboard');

  useEffect(() => {
    const handleHash = () => {
      setActiveTab(window.location.hash.replace('#', '') || 'dashboard');
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  const login = (newToken, newUser) => {
    localStorage.setItem('token', newToken);
    localStorage.setItem('user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  };

  if (!token) {
    return <AuthScreen onLogin={login} />;
  }

  return (
    <div className="app-container">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="logo">
          <i className='bx bx-buildings'></i> LuxeStays
        </div>

        <div style={{ background: 'rgba(255,255,255,0.03)', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border-color)', marginBottom: '1rem' }}>
          <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>Logged in as:</div>
          <div style={{ fontWeight: 600, marginTop: '0.2rem' }}>{user?.name}</div>
          <div style={{ fontSize: '0.75rem', color: '#10b981', marginTop: '0.2rem' }}>{user?.role}</div>
        </div>

        <nav className="nav-menu" style={{ flex: 1 }}>
          <a href="#dashboard" className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`} style={{ textDecoration: 'none' }}>
            <i className='bx bx-grid-alt'></i> Overview
          </a>
          <a href="#rooms" className={`nav-item ${activeTab === 'rooms' ? 'active' : ''}`} style={{ textDecoration: 'none' }}>
            <i className='bx bx-bed'></i> Rooms
          </a>
          <a href="#bookings" className={`nav-item ${activeTab === 'bookings' ? 'active' : ''}`} style={{ textDecoration: 'none' }}>
            <i className='bx bx-calendar'></i> Bookings
          </a>
        </nav>

        <button className="btn btn-secondary" onClick={logout} style={{ width: '100%' }}>
          <i className='bx bx-log-out'></i> Logout
        </button>
      </aside>

      {/* Main Content Area */}
      <main className="main-content">
        {activeTab === 'dashboard' && <DashboardOverview />}
        {activeTab === 'rooms' && <RoomsView />}
        {activeTab === 'bookings' && <BookingsView />}
      </main>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
