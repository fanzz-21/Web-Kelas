import React, { useState, useEffect } from "react";
import { v4 as uuidv4 } from "uuid";
import Swal from "sweetalert2";
// Import Firebase functions
import { db } from "../firebase";
import { 
  collection, 
  addDoc, 
  getDocs, 
  query, 
  where, 
  orderBy,
  onSnapshot 
} from 'firebase/firestore';

function UploadImage() {
  const [imageUpload, setImageUpload] = useState(null);
  const [pendingImageList, setPendingImageList] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const [todayUploadCount, setTodayUploadCount] = useState(0);
  
  const maxUploadSizeInBytes = 10 * 1024 * 1024; // 10MB
  const maxUploadsPerDay = 20;
  
  // Konfigurasi Cloudinary
  const CLOUDINARY_CLOUD_NAME = "dbzo7r6eq";
  const CLOUDINARY_UPLOAD_PRESET = "class_gallery_upload";
  const CLOUDINARY_FOLDER = "images";
  
  // Collection names untuk Firestore
  const COLLECTION_NAME = "gallery_images";
  
  useEffect(() => {
    fetchPendingImages();
    getTodayUploadCount();
    setupRealtimeListener();
  }, []);

  // Setup real-time listener untuk pending images
  const setupRealtimeListener = () => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const q = query(
        collection(db, COLLECTION_NAME),
        where("status", "==", "pending"),
        orderBy("uploadedAt", "desc")
      );
      
      const unsubscribe = onSnapshot(q, (querySnapshot) => {
        const pendingImages = [];
        querySnapshot.forEach((doc) => {
          const data = doc.data();
          pendingImages.push({
            id: doc.id,
            ...data
          });
        });
        setPendingImageList(pendingImages);
      }, (error) => {
        console.error("Error in pending images listener:", error);
      });
      
      return unsubscribe;
    } catch (error) {
      console.error("Error setting up real-time listener:", error);
      return null;
    }
  };

  // Fungsi untuk mengambil gambar pending dari Firebase
  const fetchPendingImages = async () => {
    try {
      const q = query(
        collection(db, COLLECTION_NAME),
        where("status", "==", "pending"),
        orderBy("uploadedAt", "desc")
      );
      
      const querySnapshot = await getDocs(q);
      const pendingImages = [];
      
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        pendingImages.push({
          id: doc.id,
          ...data
        });
      });
      
      setPendingImageList(pendingImages);
    } catch (error) {
      console.error("Error fetching pending images from Firebase:", error);
      setPendingImageList([]);
    }
  };

  // Fungsi untuk menghitung upload hari ini
  const getTodayUploadCount = async () => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayTimestamp = today.getTime();
      
      const q = query(
        collection(db, COLLECTION_NAME),
        where("uploadedAt", ">=", new Date(todayTimestamp))
      );
      
      const querySnapshot = await getDocs(q);
      setTodayUploadCount(querySnapshot.size);
    } catch (error) {
      console.error("Error getting today's upload count:", error);
      setTodayUploadCount(0);
    }
  };

  // Fungsi untuk menambahkan gambar ke Firebase dengan status pending
  const addImageToFirebase = async (imageUrl, fileName, uploadedBy = 'Anonymous') => {
    try {
      const docRef = await addDoc(collection(db, COLLECTION_NAME), {
        imageUrl: imageUrl,
        fileName: fileName,
        uploadedAt: new Date(),
        uploadedBy: uploadedBy,
        status: 'pending', // Status pending untuk approval
        cloudinaryCloudName: CLOUDINARY_CLOUD_NAME,
        folder: CLOUDINARY_FOLDER,
        fileId: uuidv4()
      });
      
      console.log("Image added to Firebase with ID: ", docRef.id);
      return docRef.id;
    } catch (error) {
      console.error("Error adding image to Firebase:", error);
      throw error;
    }
  };

  const uploadImage = async () => {
    if (!imageUpload) {
      Swal.fire({
        icon: "warning",
        title: "Tidak Ada Gambar",
        text: "Silakan pilih gambar terlebih dahulu.",
        customClass: {
          container: "sweet-alert-container",
        },
      });
      return;
    }

    try {
      // Validasi batas upload harian
      if (todayUploadCount >= maxUploadsPerDay) {
        Swal.fire({
          icon: "error",
          title: "Batas Upload Tercapai",
          text: `Anda sudah mencapai batas maksimal upload hari ini (${maxUploadsPerDay} gambar).`,
          customClass: {
            container: "sweet-alert-container",
          },
        });
        return;
      }

      // Validasi ukuran file
      if (imageUpload.size > maxUploadSizeInBytes) {
        Swal.fire({
          icon: "error",
          title: "File Terlalu Besar",
          text: "Ukuran maksimal file yang diizinkan adalah 10MB.",
          customClass: {
            container: "sweet-alert-container",
          },
        });
        return;
      }

      // Validasi tipe file
      if (!imageUpload.type.startsWith('image/')) {
        Swal.fire({
          icon: "error",
          title: "Tipe File Tidak Valid",
          text: "Silakan pilih file gambar yang valid.",
          customClass: {
            container: "sweet-alert-container",
          },
        });
        return;
      }

      setIsUploading(true);

      // Membuat FormData untuk upload ke Cloudinary
      const formData = new FormData();
      
      // Generate nama file unik
      const fileExtension = imageUpload.name.split('.').pop();
      const uniqueFileName = `${imageUpload.name.split('.')[0]}-${uuidv4()}.${fileExtension}`;
      
      formData.append("file", imageUpload);
      formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
      formData.append("folder", CLOUDINARY_FOLDER);
      formData.append("public_id", uniqueFileName.replace(`.${fileExtension}`, ''));

      // Upload ke Cloudinary
      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
        {
          method: "POST",
          body: formData,
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error?.message || "Upload gagal");
      }

      const data = await response.json();
      
      if (!data.secure_url) {
        throw new Error("Response tidak valid dari Cloudinary");
      }
      
      // Simpan ke Firebase dengan status pending
      await addImageToFirebase(
        data.secure_url, 
        uniqueFileName,
        'Anonymous' // Bisa diganti dengan user authentication nanti
      );
      
      // Update today's upload count
      setTodayUploadCount(prev => prev + 1);
      
      // Reset form
      setImageUpload(null);
      
      // Reset input file
      const fileInput = document.getElementById('imageUpload');
      if (fileInput) {
        fileInput.value = '';
      }

      // Trigger custom events untuk komponen lain
      try {
        window.dispatchEvent(new Event('cloudinaryImagePending'));
        window.dispatchEvent(new Event('firebaseImagePending'));
      } catch (eventError) {
        console.log("Event dispatch error (non-critical):", eventError);
      }

      // Tampilkan success message
      Swal.fire({
        icon: "success",
        title: "Upload Berhasil!",
        text: "Gambar Anda telah diupload dan menunggu persetujuan admin.",
        customClass: {
          container: "sweet-alert-container",
        },
      });

    } catch (error) {
      console.error("Upload error:", error);
      
      Swal.fire({
        icon: "error",
        title: "Upload Gagal",
        text: error.message || "Terjadi kesalahan saat mengupload gambar. Silakan coba lagi.",
        customClass: {
          container: "sweet-alert-container",
        },
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleImageChange = (event) => {
    try {
      const file = event.target.files?.[0];
      if (file) {
        setImageUpload(file);
      }
    } catch (error) {
      console.error("Error handling image change:", error);
      Swal.fire({
        icon: "error",
        title: "Error Pemilihan File",
        text: "Terjadi kesalahan saat memilih file. Silakan coba lagi.",
        customClass: {
          container: "sweet-alert-container",
        },
      });
    }
  };

  const resetForm = () => {
    setImageUpload(null);
    // Reset input file
    const fileInput = document.getElementById('imageUpload');
    if (fileInput) {
      fileInput.value = '';
    }
  };

  return (
    <div className="flex flex-col justify-center items-center">
      <div className="text-center mb-4">
        <h1 className="text-1xl md:text-2xl md:px-10 font-bold mb-4 w-full text-white">
          Upload Kenangan Kelas Anda
        </h1>
        <p className="text-sm text-white opacity-60">
          Upload: {todayUploadCount}/{maxUploadsPerDay} hari ini
        </p>
      </div>

      <div className="mx-auto p-4">
        <form onSubmit={(e) => e.preventDefault()}>
          <div className="mb-4">
            <input 
              type="file" 
              id="imageUpload" 
              className="hidden" 
              onChange={handleImageChange} 
              accept="image/*"
              disabled={isUploading}
            />
            <label
              htmlFor="imageUpload"
              className={`cursor-pointer border-dashed border-2 border-gray-400 rounded-lg p-4 w-56 h-auto flex items-center justify-center transition-all duration-200 hover:border-gray-300 ${
                isUploading ? 'opacity-50 cursor-not-allowed' : ''
              }`}>
              {imageUpload ? (
                <div className="w-full h-full overflow-hidden relative">
                  <img
                    src={URL.createObjectURL(imageUpload)}
                    alt="Preview"
                    className="w-full h-full object-cover rounded"
                    onError={(e) => {
                      console.error("Error loading preview image");
                      e.target.style.display = 'none';
                    }}
                  />
                  {!isUploading && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        resetForm();
                      }}
                      className="absolute top-2 right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm hover:bg-red-600 transition-colors">
                      ×
                    </button>
                  )}
                </div>
              ) : (
                <div className="text-center px-5 py-8">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    className="h-12 w-12 mx-auto text-gray-400">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                    />
                  </svg>
                  <p className="text-white opacity-60 mt-2">
                    {isUploading ? "Mengupload..." : "Klik untuk pilih gambar"}
                  </p>
                </div>
              )}
            </label>
          </div>
        </form>
      </div>

      <button
        type="button"
        className={`py-2.5 w-[60%] mb-0 md:mb-2 text-sm font-medium focus:outline-none rounded-lg border transition-all duration-200 ${
          isUploading 
            ? 'bg-gray-400 text-gray-700 cursor-not-allowed border-gray-400' 
            : 'text-gray-900 bg-white border-gray-200 hover:bg-gray-100 hover:text-blue-700 focus:z-10 focus:ring-4 focus:ring-gray-200 dark:focus:ring-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-600 dark:hover:text-white dark:hover:bg-gray-700'
        }`}
        onClick={uploadImage}
        disabled={isUploading}>
        {isUploading ? 'MENGUPLOAD...' : 'UPLOAD'}
      </button>

      {pendingImageList.length > 0 && (
        <div className="mt-4 text-white opacity-60 text-sm text-center">
          <p>Gambar menunggu persetujuan: {pendingImageList.length}</p>
          <div className="grid grid-cols-3 gap-2 mt-2 max-w-xs">
            {pendingImageList.slice(0, 6).map((image, index) => (
              <div key={image.id} className="relative">
                <img
                  src={image.imageUrl}
                  alt={`Pending ${index + 1}`}
                  className="w-full h-16 object-cover rounded border border-gray-600"
                  onError={(e) => {
                    console.error("Error loading pending image:", image.imageUrl);
                    e.target.style.display = 'none';
                  }}
                />
                <div className="absolute inset-0 bg-black bg-opacity-50 rounded flex items-center justify-center">
                  <span className="text-xs text-yellow-400">Pending</span>
                </div>
              </div>
            ))}
          </div>
          {pendingImageList.length > 6 && (
            <p className="text-xs mt-1">dan {pendingImageList.length - 6} lainnya...</p>
          )}
        </div>
      )}
    </div>
  );
}

export default UploadImage;