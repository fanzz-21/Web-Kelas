import React, { useEffect, useState } from "react"
import Backdrop from "@mui/material/Backdrop"
import Box from "@mui/material/Box"
import Modal from "@mui/material/Modal"
import Typography from "@mui/material/Typography"
import { useSpring, animated } from "@react-spring/web"
import CloseIcon from "@mui/icons-material/Close"
// Import Firebase functions
import { db } from "../firebase";
import { 
  collection, 
  getDocs, 
  query, 
  orderBy,
  onSnapshot 
} from 'firebase/firestore';

export default function ButtonRequest() {
	const [open, setOpen] = useState(false)
	const [loading, setLoading] = useState(false)
	const [error, setError] = useState(null)
	const handleOpen = () => setOpen(true)
	const handleClose = () => setOpen(false)

	const fade = useSpring({
		opacity: open ? 1 : 0,
		config: {
			duration: 200,
		},
	})

	const [allImages, setAllImages] = useState([])

	// Collection name untuk Firestore
	const COLLECTION_NAME = "gallery_images"

	// Fungsi untuk mengambil semua gambar (approved + pending + rejected) dari Firebase
	const fetchAllImagesFromFirebase = async () => {
		try {
			setLoading(true)
			setError(null)
			
			const q = query(
				collection(db, COLLECTION_NAME),
				orderBy("uploadedAt", "desc") // Urutkan berdasarkan tanggal upload terbaru
			)
			
			const querySnapshot = await getDocs(q)
			const imagesList = []
			
			querySnapshot.forEach((doc) => {
				const data = doc.data()
				imagesList.push({
					id: doc.id,
					url: data.imageUrl,
					uploadedAt: data.uploadedAt,
					uploadedBy: data.uploadedBy || 'Anonymous',
					status: data.status, // pending, approved, rejected
					fileName: data.fileName || 'Unknown',
					approvedAt: data.approvedAt || null,
					approvedBy: data.approvedBy || null,
					rejectedAt: data.rejectedAt || null,
					rejectedBy: data.rejectedBy || null,
					rejectionReason: data.rejectionReason || null
				})
			})
			
			setAllImages(imagesList)
		} catch (error) {
			console.error("Error fetching images from Firebase:", error)
			setError("Gagal memuat daftar gambar")
			setAllImages([])
		} finally {
			setLoading(false)
		}
	}

	// Setup real-time listener untuk semua gambar
	const setupRealtimeListener = () => {
		try {
			const q = query(
				collection(db, COLLECTION_NAME),
				orderBy("uploadedAt", "desc")
			)
			
			const unsubscribe = onSnapshot(q, (querySnapshot) => {
				const imagesList = []
				querySnapshot.forEach((doc) => {
					const data = doc.data()
					imagesList.push({
						id: doc.id,
						url: data.imageUrl,
						uploadedAt: data.uploadedAt,
						uploadedBy: data.uploadedBy || 'Anonymous',
						status: data.status,
						fileName: data.fileName || 'Unknown',
						approvedAt: data.approvedAt || null,
						approvedBy: data.approvedBy || null,
						rejectedAt: data.rejectedAt || null,
						rejectedBy: data.rejectedBy || null,
						rejectionReason: data.rejectionReason || null
					})
				})
				setAllImages(imagesList)
				setLoading(false)
			}, (error) => {
				console.error("Error in real-time listener:", error)
				setError("Koneksi real-time terputus")
			})
			
			return unsubscribe
		} catch (error) {
			console.error("Error setting up real-time listener:", error)
			return null
		}
	}

	useEffect(() => {
		// Setup real-time listener
		const unsubscribe = setupRealtimeListener()
		
		// Fallback: fetch data once jika real-time gagal
		if (!unsubscribe) {
			fetchAllImagesFromFirebase()
		}
		
		// Listen untuk custom events (optional, karena real-time sudah handle)
		const handleImageUpdate = () => {
			if (!unsubscribe) {
				fetchAllImagesFromFirebase()
			}
		}
		
		window.addEventListener('firebaseImagePending', handleImageUpdate)
		window.addEventListener('firebaseImageApproved', handleImageUpdate)
		window.addEventListener('firebaseImageRejected', handleImageUpdate)
		
		// Cleanup
		return () => {
			if (unsubscribe && typeof unsubscribe === 'function') {
				unsubscribe()
			}
			window.removeEventListener('firebaseImagePending', handleImageUpdate)
			window.removeEventListener('firebaseImageApproved', handleImageUpdate)
			window.removeEventListener('firebaseImageRejected', handleImageUpdate)
		}
	}, [])

	// Fungsi untuk menformat tanggal
	const formatDate = (timestamp) => {
		if (!timestamp) return 'Unknown'
		try {
			// Handle Firebase Timestamp
			const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp)
			return date.toLocaleString('id-ID', {
				year: 'numeric',
				month: 'short',
				day: 'numeric',
				hour: '2-digit',
				minute: '2-digit'
			})
		} catch (error) {
			console.error("Error formatting date:", error)
			return 'Invalid Date'
		}
	}

	// Fungsi untuk mendapatkan warna status badge
	const getStatusBadge = (status) => {
		switch (status) {
			case 'pending':
				return {
					className: "px-2 py-1 text-xs bg-yellow-600 text-white rounded-full",
					text: "Menunggu"
				}
			case 'approved':
				return {
					className: "px-2 py-1 text-xs bg-green-600 text-white rounded-full",
					text: "Disetujui"
				}
			case 'rejected':
				return {
					className: "px-2 py-1 text-xs bg-red-600 text-white rounded-full",
					text: "Ditolak"
				}
			default:
				return {
					className: "px-2 py-1 text-xs bg-gray-600 text-white rounded-full",
					text: "Unknown"
				}
		}
	}

	// Statistik gambar
	const imageStats = {
		total: allImages.length,
		pending: allImages.filter(img => img.status === 'pending').length,
		approved: allImages.filter(img => img.status === 'approved').length,
		rejected: allImages.filter(img => img.status === 'rejected').length
	}

	return (
		<div>
			<button
				onClick={handleOpen}
				className="flex items-center space-x-2 text-white px-6 py-4 relative"
				id="SendRequest">
				<img src="/Request.png" alt="Icon" className="w-6 h-6 relative bottom-1" />
				<span className="text-base lg:text-1xl">Request</span>
				{/* Badge untuk pending count */}
				{imageStats.pending > 0 && (
					<span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
						{imageStats.pending > 99 ? '99+' : imageStats.pending}
					</span>
				)}
			</button>

			<Modal
				aria-labelledby="spring-modal-title"
				aria-describedby="spring-modal-description"
				open={open}
				onClose={handleClose}
				closeAfterTransition
				BackdropComponent={Backdrop}
				BackdropProps={{
					timeout: 500,
				}}>
				<animated.div style={fade}>
					<Box className="modal-container">
						<CloseIcon
							style={{ 
								position: "absolute", 
								top: "10px", 
								right: "10px", 
								cursor: "pointer",
								color: "grey",
							}}
							onClick={handleClose}
						/>
						<Typography id="spring-modal-description" sx={{ mt: 2 }}>
							<h6 className="text-center text-white text-2xl mb-3">Request Status</h6>
							
							{/* Statistik */}
							<div className="flex justify-center gap-4 mb-4 text-xs">
								<div className="text-center">
									<div className="text-white font-bold">{imageStats.total}</div>
									<div className="text-gray-400">Total</div>
								</div>
								<div className="text-center">
									<div className="text-yellow-400 font-bold">{imageStats.pending}</div>
									<div className="text-gray-400">Menunggu</div>
								</div>
								<div className="text-center">
									<div className="text-green-400 font-bold">{imageStats.approved}</div>
									<div className="text-gray-400">Disetujui</div>
								</div>
								<div className="text-center">
									<div className="text-red-400 font-bold">{imageStats.rejected}</div>
									<div className="text-gray-400">Ditolak</div>
								</div>
							</div>
							
							{/* Loading state */}
							{loading && (
								<div className="text-center text-white opacity-60 py-8">
									<div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white mx-auto mb-2"></div>
									<p>Memuat daftar gambar...</p>
								</div>
							)}

							{/* Error state */}
							{error && (
								<div className="text-center text-red-400 py-8">
									<p>{error}</p>
									<button 
										onClick={fetchAllImagesFromFirebase}
										className="mt-2 px-4 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700"
									>
										Coba Lagi
									</button>
								</div>
							)}

							{/* Empty state */}
							{!loading && !error && allImages.length === 0 && (
								<div className="text-center text-white opacity-60 py-8">
									<p>Belum ada gambar yang diupload</p>
									<p className="text-sm mt-2">Upload gambar untuk melihatnya di sini</p>
								</div>
							)}

							{/* Image list */}
							{!loading && !error && allImages.length > 0 && (
								<div className="h-[22rem] overflow-y-scroll overflow-y-scroll-no-thumb">
									{allImages.map((imageData, index) => {
										const statusBadge = getStatusBadge(imageData.status)
										return (
											<div
												key={imageData.id || index}
												className="flex justify-between items-center px-5 py-3 mt-2 hover:bg-gray-800 rounded transition-colors"
												id="LayoutIsiButtonRequest">
												<div className="flex items-center space-x-3 w-full">
													<img
														src={imageData.url}
														alt={`Image ${index + 1}`}
														className={`h-12 w-12 rounded object-cover ${
															imageData.status === 'pending' ? 'blur-sm' : 
															imageData.status === 'rejected' ? 'grayscale blur-sm' : ''
														}`}
														onError={(e) => {
															console.error("Error loading request image:", imageData.url)
															e.target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCA0MCA0MCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHJlY3Qgd2lkdGg9IjQwIiBoZWlnaHQ9IjQwIiBmaWxsPSIjNEI1NTYzIi8+CjxwYXRoIGQ9Ik0yMCAzMEMyNi42Mjc0IDMwIDMwIDI2LjYyNzQgMzAgMjBDMzAgMTMuMzcyNiAyNi42Mjc0IDEwIDIwIDEwQzEzLjM3MjYgMTAgMTAgMTMuMzcyNiAxMCAyMEMxMCAyNi42Mjc0IDEzLjM3MjYgMzAgMjAgMzBaIiBzdHJva2U9IiM5Q0EzQUYiIHN0cm9rZS13aWR0aD0iMiIvPgo8cGF0aCBkPSJNMjAgMjRWMjAiIHN0cm9rZT0iIzlDQTNBRiIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiLz4KPC9zdmc+Cg=='
														}}
													/>
													<div className="flex-1">
														<div className="flex items-center justify-between">
															<div className="flex items-center space-x-2">
																<span className="text-white text-sm">
																	{formatDate(imageData.uploadedAt)}
																</span>
																<span className={statusBadge.className}>
																	{statusBadge.text}
																</span>
															</div>
														</div>
														<div className="flex items-center justify-between mt-1">
															<span className="text-gray-400 text-xs">
																by {imageData.uploadedBy}
															</span>
															{imageData.fileName && (
																<span className="text-gray-500 text-xs truncate max-w-32">
																	{imageData.fileName}
																</span>
															)}
														</div>
														
														{/* Additional info for approved/rejected */}
														{imageData.status === 'approved' && imageData.approvedAt && (
															<div className="text-green-400 text-xs mt-1">
																Disetujui: {formatDate(imageData.approvedAt)}
																{imageData.approvedBy && ` oleh ${imageData.approvedBy}`}
															</div>
														)}
														
														{imageData.status === 'rejected' && (
															<div className="text-red-400 text-xs mt-1">
																Ditolak: {imageData.rejectedAt && formatDate(imageData.rejectedAt)}
																{imageData.rejectedBy && ` oleh ${imageData.rejectedBy}`}
																{imageData.rejectionReason && (
																	<div className="text-red-300 text-xs mt-1 italic">
																		Alasan: {imageData.rejectionReason}
																	</div>
																)}
															</div>
														)}
													</div>
												</div>
											</div>
										)
									})}
								</div>
							)}
							
							<div className="text-white text-[0.7rem] mt-5 text-center opacity-60">
								Data diperbarui secara real-time dari database
							</div>
						</Typography>
					</Box>
				</animated.div>
			</Modal>
		</div>
	)
}