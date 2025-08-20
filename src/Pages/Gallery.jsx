import React, { useEffect, useState } from "react"
import Slider from "react-slick"
import "slick-carousel/slick/slick.css"
import "slick-carousel/slick/slick-theme.css"
import ButtonSend from "../components/ButtonSend"
import ButtonRequest from "../components/ButtonRequest"
import Modal from "@mui/material/Modal"
import { Box, IconButton } from "@mui/material"
import CloseIcon from "@mui/icons-material/Close"
import { useSpring, animated } from "@react-spring/web"
// Firebase imports
import { initializeApp } from 'firebase/app'
import { 
  getFirestore, 
  collection, 
  addDoc, 
  getDocs, 
  deleteDoc, 
  doc, 
  onSnapshot,
  query,
  orderBy,
  where 
} from 'firebase/firestore'

// Konfigurasi Firebase 
const firebaseConfig = {
  apiKey: "AIzaSyDZF8YYqJ8x1aBNEz5sJ91XiNgIkar3uec",
  authDomain: "aeternus-52a8c.firebaseapp.com",
  projectId: "aeternus-52a8c",
  storageBucket: "aeternus-52a8c.firebasestorage.app",
  messagingSenderId: "222339638565",
  appId: "1:222339638565:web:24c75168d7ed65607ee6cc",
  measurementId: "G-0JF2VRHZ51"
}

// Initialize Firebase
const app = initializeApp(firebaseConfig)
const db = getFirestore(app)

const Gallery = () => {
	const [images, setImages] = useState([])
	const [loading, setLoading] = useState(true)
	const [error, setError] = useState(null)
	const [open, setOpen] = useState(false)
	const [selectedImage, setSelectedImage] = useState(null)

	// Konfigurasi Cloudinary
	const CLOUDINARY_CLOUD_NAME = "dbzo7r6eq"
	const CLOUDINARY_FOLDER = "images"
	
	// Collection name untuk Firestore
	const COLLECTION_NAME = "gallery_images"

	const modalFade = useSpring({
		opacity: open ? 1 : 0,
		config: { duration: 300 },
	})

	// Fungsi untuk mengambil gambar dari Firebase Firestore
	const fetchImagesFromFirebase = async () => {
		try {
			setLoading(true)
			setError(null)
			
			const q = query(
				collection(db, COLLECTION_NAME),
				where("status", "==", "approved"), // Hanya gambar yang sudah disetujui
				orderBy("uploadedAt", "desc") // Urutkan berdasarkan tanggal upload terbaru
			)
			
			const querySnapshot = await getDocs(q)
			const imageList = []
			
			querySnapshot.forEach((doc) => {
				const data = doc.data()
				imageList.push({
					id: doc.id,
					url: data.imageUrl,
					uploadedAt: data.uploadedAt,
					uploadedBy: data.uploadedBy || 'Anonymous',
					status: data.status
				})
			})
			
			setImages(imageList)
		} catch (error) {
			console.error("Error fetching images from Firebase:", error)
			setError("Gagal memuat gambar. Silakan coba lagi.")
			setImages([])
		} finally {
			setLoading(false)
		}
	}

	// Real-time listener untuk perubahan data di Firebase
	const setupRealtimeListener = () => {
		try {
			const q = query(
				collection(db, COLLECTION_NAME),
				where("status", "==", "approved"),
				orderBy("uploadedAt", "desc")
			)
			
			const unsubscribe = onSnapshot(q, (querySnapshot) => {
				const imageList = []
				querySnapshot.forEach((doc) => {
					const data = doc.data()
					imageList.push({
						id: doc.id,
						url: data.imageUrl,
						uploadedAt: data.uploadedAt,
						uploadedBy: data.uploadedBy || 'Anonymous',
						status: data.status
					})
				})
				setImages(imageList)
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

	// Fungsi untuk menambah gambar baru ke Firebase (dipanggil dari komponen lain)
	const addImageToFirebase = async (imageUrl, uploadedBy = 'Anonymous') => {
		try {
			const docRef = await addDoc(collection(db, COLLECTION_NAME), {
				imageUrl: imageUrl,
				uploadedAt: new Date(),
				uploadedBy: uploadedBy,
				status: 'pending', // Status awal pending, perlu approval admin
				cloudinaryCloudName: CLOUDINARY_CLOUD_NAME,
				folder: CLOUDINARY_FOLDER
			})
			
			console.log("Image added to Firebase with ID: ", docRef.id)
			return docRef.id
		} catch (error) {
			console.error("Error adding image to Firebase:", error)
			throw error
		}
	}

	// Fungsi untuk menghapus gambar dari Firebase
	const deleteImageFromFirebase = async (imageId) => {
		try {
			await deleteDoc(doc(db, COLLECTION_NAME, imageId))
			console.log("Image deleted from Firebase:", imageId)
		} catch (error) {
			console.error("Error deleting image from Firebase:", error)
			throw error
		}
	}

	// Expose functions ke window untuk digunakan komponen lain
	useEffect(() => {
		window.galleryFirebaseAPI = {
			addImage: addImageToFirebase,
			deleteImage: deleteImageFromFirebase,
			refreshImages: fetchImagesFromFirebase
		}
		
		return () => {
			delete window.galleryFirebaseAPI
		}
	}, [])

	useEffect(() => {
		// Setup real-time listener
		const unsubscribe = setupRealtimeListener()
		
		// Fallback: fetch data once jika real-time gagal
		if (!unsubscribe) {
			fetchImagesFromFirebase()
		}
		
		// Cleanup listener saat component unmount
		return () => {
			if (unsubscribe && typeof unsubscribe === 'function') {
				unsubscribe()
			}
		}
	}, [])

	const settings = {
		centerMode: true,
		centerPadding: "30px",
		slidesToShow: 3,
		slidesToScroll: 1,
		autoplay: true,
		autoplaySpeed: 2000,
		dots: true,
		infinite: images.length > 1,
		responsive: [
			{
				breakpoint: 768,
				settings: {
					arrows: false,
					centerMode: true,
					centerPadding: "50px",
					slidesToShow: 1,
					dots: false,
					infinite: images.length > 1,
				},
			},
			{
				breakpoint: 480,
				settings: {
					arrows: false,
					centerMode: true,
					centerPadding: "70px",
					slidesToShow: 1,
					dots: false,
					infinite: images.length > 1,
				},
			},
		],
	}

	const handleImageClick = (imageData) => {
		setSelectedImage(imageData)
		setOpen(true)
	}

	const handleCloseModal = () => {
		setOpen(false)
		setSelectedImage(null)
	}

	// Fungsi untuk mengoptimasi gambar Cloudinary
	const getOptimizedImageUrl = (originalUrl, width = 300, height = 200) => {
		try {
			if (!originalUrl) return ''
			return originalUrl.replace('/upload/', `/upload/w_${width},h_${height},c_fill,q_auto,f_auto/`)
		} catch (error) {
			console.error("Error optimizing image URL:", error)
			return originalUrl
		}
	}

	const getFullImageUrl = (originalUrl) => {
		try {
			if (!originalUrl) return ''
			return originalUrl.replace('/upload/', '/upload/q_auto,f_auto/')
		} catch (error) {
			console.error("Error getting full image URL:", error)
			return originalUrl
		}
	}

	// Loading state
	if (loading) {
		return (
			<div className="text-white text-center py-8">
				<div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto mb-4"></div>
				<p className="opacity-60">Memuat galeri...</p>
			</div>
		)
	}

	// Error state
	if (error) {
		return (
			<div className="text-white text-center py-8">
				<p className="text-red-400 mb-4">{error}</p>
				<button 
					onClick={fetchImagesFromFirebase}
					className="bg-blue-500 hover:bg-blue-600 px-4 py-2 rounded text-white"
				>
					Coba Lagi
				</button>
			</div>
		)
	}

	return (
		<>
			<div className="text-white opacity-60 text-base font-semibold mb-4 mx-[10%] mt-10 lg:text-center lg:text-3xl lg:mb-8" id="Gallery">
				Class Gallery
				{images.length > 0 && (
					<span className="text-sm ml-2 opacity-40">({images.length} foto)</span>
				)}
			</div>
			
			<div id="Carousel">
				{images.length > 0 ? (
					<Slider {...settings}>
						{images.map((imageData, index) => (
							<div key={imageData.id || index}>
								<img
									src={getOptimizedImageUrl(imageData.url)}
									alt={`Gallery Image ${index + 1}`}
									onClick={() => handleImageClick(imageData)}
									style={{ 
										cursor: "pointer",
										width: "100%",
										height: "200px",
										objectFit: "cover",
										borderRadius: "8px"
									}}
									onError={(e) => {
										console.error("Error loading image:", imageData.url)
										e.target.style.display = 'none'
									}}
								/>
							</div>
						))}
					</Slider>
				) : (
					<div className="text-white text-center py-8 opacity-60">
						<p>Belum ada gambar yang disetujui. Upload foto untuk melihatnya di sini!</p>
					</div>
				)}
			</div>

			<div className="flex justify-center items-center gap-6 text-base mt-5 lg:mt-8">
				<ButtonSend />
				<ButtonRequest />
			</div>

			{selectedImage && (
				<Modal
					open={open}
					onClose={handleCloseModal}
					aria-labelledby="image-modal"
					aria-describedby="image-modal-description"
					className="flex justify-center items-center">
					<animated.div
						style={{
							...modalFade,
							maxWidth: "90vw",
							maxHeight: "auto",
							display: "flex",
							flexDirection: "column",
							justifyContent: "center",
							alignItems: "center",
							position: "relative",
						}}
						className="p-2 rounded-lg">
						<IconButton
							edge="end"
							color="inherit"
							onClick={handleCloseModal}
							aria-label="close"
							sx={{
								position: "absolute",
								top: "12px",
								right: "23px",
								backgroundColor: "white",
								borderRadius: "50%",
								zIndex: 1000,
							}}>
							<CloseIcon />
						</IconButton>
						<div className="w-full">
							<img
								src={getFullImageUrl(selectedImage.url)}
								alt="Selected Image"
								style={{ maxWidth: "100%", maxHeight: "100vh", borderRadius: "8px" }}
								onError={(e) => {
									console.error("Error loading selected image:", selectedImage.url)
								}}
							/>
							{/* Info gambar */}
							<div className="text-white text-center mt-2 opacity-70">
								<p className="text-sm">
									Diupload oleh: {selectedImage.uploadedBy}
								</p>
								<p className="text-xs">
									{selectedImage.uploadedAt && 
										new Date(selectedImage.uploadedAt.toDate()).toLocaleDateString('id-ID')
									}
								</p>
							</div>
						</div>
					</animated.div>
				</Modal>
			)}
		</>
	)
}

export default Gallery